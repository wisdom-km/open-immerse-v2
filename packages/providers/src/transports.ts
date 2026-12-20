import type {
  BudgetGate,
  ChatApiFormat,
  ChatChunk,
  ChatRequest,
  EgressCheck,
  OcrRequest,
  OcrResult,
  ProviderAuthorizer,
  ProviderFailure,
  ProviderRegistryRecord,
  Reservation,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { authorizeRequest } from "./auth/apply.js";
import { chatUsage, providerFailure } from "./failure.js";
import {
  buildFormatCall,
  mapFormatError,
  parseFormatResponse,
  readFormatStreamLine,
  sseEventName,
} from "./formats/dispatch.js";
import { combineSignals, isAbortError } from "./http/abort.js";
import { hostAllowed, hostnameOf, urlContainsSecret } from "./http/host.js";
import { postJson, type FetchLike } from "./http/client.js";
import { readSseLines } from "./http/sse.js";
import type { ChatImageSource } from "./images.js";
import { isChatApiFormat } from "./registry/registry.js";
import { secretsFromHeaders } from "./redact.js";
import { requestHasImage, resolveChatRequest } from "./resolve-chat.js";
import { applyStreamUsage, emptyStreamUsage } from "./stream-usage.js";

export type ChatTransportDeps = Readonly<{
  record: ProviderRegistryRecord;
  authorizer: ProviderAuthorizer;
  egress: EgressCheck;
  budget: BudgetGate;
  images: ChatImageSource;
  timeoutMs: number;
  capability: string;
  fetch?: FetchLike;
  nowMs?: () => number;
}>;

export type ChatTransport = {
  send(
    request: ChatRequest,
    reservation: Reservation,
    signal?: AbortSignal,
  ): AsyncIterable<Result<ChatChunk, ProviderFailure>>;
};

export type OcrTransport = {
  recognize(
    request: OcrRequest,
    reservation: Reservation,
    signal?: AbortSignal,
  ): Promise<Result<OcrResult, ProviderFailure>>;
};

export function createChatTransport(deps: ChatTransportDeps): ChatTransport {
  return {
    send(request, reservation, signal) {
      return sendChat(deps, request, reservation, signal);
    },
  };
}

export function createOcrTransport(): OcrTransport {
  return {
    recognize() {
      return Promise.resolve({
        ok: false,
        error: providerFailure({ kind: "invalid_request", retryable: false }),
      });
    },
  };
}

async function* sendChat(
  deps: ChatTransportDeps,
  request: ChatRequest,
  reservation: Reservation,
  signal?: AbortSignal,
): AsyncIterable<Result<ChatChunk, ProviderFailure>> {
  if (signal?.aborted) {
    await deps.budget.release(reservation.id);
    yield fail("timeout");
    return;
  }
  const prepared = await prepareSend(deps, request, reservation);
  if (!prepared.ok) {
    yield prepared;
    return;
  }
  const stream = request.stream && deps.record.capabilities.streaming;
  const resolved = await resolveChatRequest(
    request,
    deps.record.modelId,
    stream,
    deps.images,
  );
  if (!resolved.ok) {
    await deps.budget.release(reservation.id);
    yield resolved;
    return;
  }
  const call = buildFormatCall(
    prepared.value.format,
    deps.record.baseUrl,
    resolved.value,
  );
  if (headerSecretInUrl(call.url, prepared.value.headers)) {
    await deps.budget.release(reservation.id);
    yield {
      ok: false,
      error: providerFailure({ kind: "invalid_request", retryable: false }),
    };
    return;
  }
  if (signal?.aborted) {
    await deps.budget.release(reservation.id);
    yield fail("timeout");
    return;
  }
  const fetchImpl = deps.fetch ?? defaultFetch;
  const response = await postJson({
    fetch: fetchImpl,
    url: call.url,
    headers: prepared.value.headers,
    body: call.body,
    timeoutMs: deps.timeoutMs,
    stream,
    ...(signal === undefined ? {} : { signal }),
  });
  if (!response.ok) {
    const failure =
      response.status === 0
        ? response.failure
        : mapFormatError(
            prepared.value.format,
            response.status,
            response.headers,
            response.text,
            now(deps),
            secretsFromHeaders(prepared.value.headers),
          );
    await settleOrRelease(deps, reservation, failure, stream);
    yield { ok: false, error: failure };
    return;
  }
  if (!stream) {
    yield* emitComplete(
      deps,
      reservation,
      prepared.value.format,
      response.text,
    );
    return;
  }
  yield* emitStream(
    deps,
    reservation,
    prepared.value.format,
    response.body,
    response.text,
    signal,
  );
}

async function prepareSend(
  deps: ChatTransportDeps,
  request: ChatRequest,
  reservation: Reservation,
): Promise<
  Result<
    { format: ChatApiFormat; headers: Record<string, string> },
    ProviderFailure
  >
> {
  if (!isChatApiFormat(deps.record.format)) {
    await deps.budget.release(reservation.id);
    return fail("invalid_request");
  }
  if (!hostAllowed(deps.record.baseUrl, deps.record.allowedHosts)) {
    await deps.budget.release(reservation.id);
    return fail("invalid_request");
  }
  if (!deps.record.capabilities.chat) {
    await deps.budget.release(reservation.id);
    return fail("invalid_request");
  }
  if (requestHasImage(request) && !deps.record.capabilities.vision) {
    await deps.budget.release(reservation.id);
    return fail("invalid_request");
  }
  const host = hostnameOf(deps.record.baseUrl);
  if (host === null) {
    await deps.budget.release(reservation.id);
    return fail("invalid_request");
  }
  const decision = await deps.egress.check({
    vendorId: deps.record.vendorId,
    capability: deps.capability,
    host,
  });
  if (decision !== "allow") {
    await deps.budget.release(reservation.id);
    return fail("invalid_request");
  }
  const authorized = await authorizeRequest({
    authorizer: deps.authorizer,
    vendorId: deps.record.vendorId,
    host,
    slot: deps.record.credentialSlot,
    format: deps.record.format,
  });
  if (!authorized.ok) {
    await deps.budget.release(reservation.id);
    return fail(
      authorized.error === "secret_missing" ? "auth" : "invalid_request",
    );
  }
  return {
    ok: true,
    value: { format: deps.record.format, headers: authorized.value },
  };
}

async function* emitComplete(
  deps: ChatTransportDeps,
  reservation: Reservation,
  format: ChatApiFormat,
  text: string,
): AsyncIterable<Result<ChatChunk, ProviderFailure>> {
  const parsed = parseFormatResponse(format, text);
  if (parsed === null) {
    await deps.budget.settle(reservation.id, chatUsage("unknown"));
    yield fail("service_failed");
    return;
  }
  await deps.budget.settle(reservation.id, parsed.usage);
  yield {
    ok: true,
    value: { textDelta: parsed.text, done: true, usage: parsed.usage },
  };
}

async function* emitStream(
  deps: ChatTransportDeps,
  reservation: Reservation,
  format: ChatApiFormat,
  body: ReadableStream<Uint8Array> | null,
  fallbackText: string,
  signal?: AbortSignal,
): AsyncIterable<Result<ChatChunk, ProviderFailure>> {
  let usageState = emptyStreamUsage();
  let eventName = "";
  let sawDone = format === "gemini-generate-content";
  let closed = false;
  const streamSignal = combineSignals(deps.timeoutMs, signal);
  const closeReservation = async (): Promise<void> => {
    if (closed) {
      return;
    }
    closed = true;
    await deps.budget.settle(reservation.id, usageState.report);
  };
  try {
    for await (const line of readSseLines(body, fallbackText, streamSignal)) {
      eventName = sseEventName(line, eventName);
      if (line.trim() === "") {
        eventName = "";
        continue;
      }
      const piece = readFormatStreamLine(format, line, eventName);
      usageState = applyStreamUsage(usageState, piece);
      if (piece.type === "delta") {
        yield { ok: true, value: { textDelta: piece.text, done: false } };
      } else if (piece.type === "done") {
        sawDone = true;
      }
    }
    if (!sawDone) {
      await closeReservation();
      yield fail("service_failed");
      return;
    }
    await closeReservation();
    yield {
      ok: true,
      value: { textDelta: "", done: true, usage: usageState.report },
    };
  } catch (error) {
    await closeReservation();
    yield fail(
      isAbortError(error) || streamSignal.aborted
        ? "timeout"
        : "service_failed",
    );
  } finally {
    await closeReservation();
  }
}

async function settleOrRelease(
  deps: ChatTransportDeps,
  reservation: Reservation,
  failure: ProviderFailure,
  stream: boolean,
): Promise<void> {
  if (failure.kind === "timeout" || stream) {
    await deps.budget.settle(reservation.id, chatUsage("unknown"));
    return;
  }
  if (failure.httpStatus === null) {
    await deps.budget.release(reservation.id);
    return;
  }
  await deps.budget.settle(reservation.id, chatUsage("unknown"));
}

function fail(kind: ProviderFailure["kind"]): Result<never, ProviderFailure> {
  return {
    ok: false,
    error: providerFailure({ kind, retryable: false }),
  };
}

function headerSecretInUrl(
  url: string,
  headers: Readonly<Record<string, string>>,
): boolean {
  for (const value of Object.values(headers)) {
    const token = value.startsWith("Bearer ") ? value.slice(7) : value;
    if (urlContainsSecret(url, token)) {
      return true;
    }
  }
  return url.includes("key=");
}

function now(deps: ChatTransportDeps): number {
  return deps.nowMs === undefined ? Date.now() : deps.nowMs();
}

const defaultFetch: FetchLike = (url, init) => fetch(url, init);
