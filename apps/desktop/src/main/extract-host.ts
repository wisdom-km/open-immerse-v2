import { randomUUID } from "node:crypto";

import type {
  ExtractedPage,
  IngestCancel,
  IngestResult,
  PageExtractor,
  PageTextLayerExtract,
} from "./ingest-local-types.js";
import type { ExtractEvents } from "./extract-events.js";

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_USED_LIMIT = 1024;
const DOCUMENT_ID = /^[0-9a-f]{64}$/;
const ASSET_ID = /^[^/\\]+$/;

export type ExtractHost = {
  readonly extractor: PageExtractor;
  readonly submit: (payload: unknown) => Promise<unknown>;
  readonly pageCountOf: (documentId: string) => number | undefined;
  readonly close: () => void;
};

export type ExtractHostOptions = {
  readonly events: ExtractEvents;
  readonly timeoutMs?: number;
  readonly usedLimit?: number;
  readonly nextRequestId?: () => string;
  readonly documentExists?: (documentId: string) => boolean;
  readonly rememberPageCount?: (documentId: string, pageCount: number) => void;
};

type Pending = {
  readonly requestId: string;
  readonly documentId: string;
  readonly page: number;
  readonly resolve: (result: IngestResult<ExtractedPage>) => void;
  readonly timer: ReturnType<typeof setTimeout>;
  pulling: boolean;
  settled: boolean;
  readonly released: Promise<void>;
  readonly release: () => void;
};

export function createExtractHost(options: ExtractHostOptions): ExtractHost {
  const pending = new Map<string, Pending>();
  const used = new Set<string>();
  const pageCounts = new Map<string, number>();
  const closed = { value: false };
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const usedLimit = options.usedLimit ?? DEFAULT_USED_LIMIT;
  const nextRequestId = options.nextRequestId ?? (() => randomUUID());

  return {
    extractor: {
      extract(input) {
        return extractPage(input);
      },
    },
    submit(payload) {
      return Promise.resolve(acceptSubmit(payload));
    },
    pageCountOf(documentId) {
      return pageCounts.get(documentId);
    },
    close() {
      closed.value = true;
      for (const ticket of [...pending.values()]) {
        settle(pending, ticket, fail("cancelled"));
      }
    },
  };

  function extractPage(input: {
    readonly documentId: string;
    readonly page: number;
    readonly signal?: IngestCancel;
  }): Promise<IngestResult<ExtractedPage>> {
    if (closed.value) {
      return Promise.resolve(fail("rejected"));
    }
    if (!validExtract(input, options.documentExists)) {
      return Promise.resolve(fail("not_found"));
    }
    const known = pageCounts.get(input.documentId);
    if (known !== undefined && input.page > known) {
      return Promise.resolve(fail("rejected"));
    }
    if (input.signal?.aborted === true) {
      return Promise.resolve(fail("cancelled"));
    }
    const requestId = uniqueRequestId(used, nextRequestId, usedLimit);
    return waitForSubmit(requestId, input);
  }

  function waitForSubmit(
    requestId: string,
    input: {
      readonly documentId: string;
      readonly page: number;
      readonly signal?: IngestCancel;
    },
  ): Promise<IngestResult<ExtractedPage>> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        const ticket = pending.get(requestId);
        if (ticket !== undefined) {
          settle(pending, ticket, fail("rejected"));
        }
      }, timeoutMs);
      const ticket = pendingTicket({
        requestId,
        documentId: input.documentId,
        page: input.page,
        resolve,
        timer,
      });
      pending.set(requestId, ticket);
      options.events.emitExtractPage({
        requestId,
        documentId: input.documentId,
        page: input.page,
      });
      listenAbort(input.signal, ticket);
    });
  }

  function listenAbort(
    signal: IngestCancel | undefined,
    ticket: Pending,
  ): void {
    if (signal === undefined || !isAbortSignal(signal)) {
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        if (pending.get(ticket.requestId) === ticket) {
          settle(pending, ticket, fail("cancelled"));
        }
      },
      { once: true },
    );
  }

  function acceptSubmit(payload: unknown): unknown {
    const parsed = readSubmit(payload);
    if (parsed === null) {
      return ipcFail("rejected");
    }
    const ticket = pending.get(parsed.requestId);
    if (ticket === undefined) {
      return ipcFail("unknown_request");
    }
    if (
      ticket.documentId !== parsed.documentId ||
      ticket.page !== parsed.page
    ) {
      return ipcFail("rejected");
    }
    if (ticket.pulling || ticket.settled) {
      return ipcFail("unknown_request");
    }
    if (!parsed.ok) {
      settle(pending, ticket, fail(mapExtractFailure(parsed.code)));
      return { ok: true, value: { requestId: parsed.requestId } };
    }
    ticket.pulling = true;
    void finishSuccess(ticket, parsed);
    return { ok: true, value: { requestId: parsed.requestId } };
  }

  async function finishSuccess(
    ticket: Pending,
    parsed: Extract<SubmitView, { ok: true }>,
  ): Promise<void> {
    if (parsed.page > parsed.pageCount) {
      settle(pending, ticket, fail("rejected"));
      return;
    }
    pageCounts.set(parsed.documentId, parsed.pageCount);
    options.rememberPageCount?.(parsed.documentId, parsed.pageCount);
    const bytes = await pullUntilSettled(ticket, parsed.assetId);
    if (ticket.settled) {
      return;
    }
    if (bytes === undefined) {
      settle(pending, ticket, fail("rejected"));
      return;
    }
    settle(pending, ticket, {
      ok: true,
      value: extractedOf(parsed, bytes),
    });
  }

  async function pullUntilSettled(
    ticket: Pending,
    assetId: string,
  ): Promise<Uint8Array | undefined> {
    const pulled = options.events.pullPageImage(assetId);
    return await Promise.race([
      pulled.then(
        (bytes) => bytes,
        () => undefined,
      ),
      ticket.released.then(() => undefined),
    ]);
  }
}

function pendingTicket(input: {
  readonly requestId: string;
  readonly documentId: string;
  readonly page: number;
  readonly resolve: (result: IngestResult<ExtractedPage>) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}): Pending {
  const gate = { release: (): void => undefined };
  const released = new Promise<void>((resolve) => {
    gate.release = resolve;
  });
  return {
    requestId: input.requestId,
    documentId: input.documentId,
    page: input.page,
    resolve: input.resolve,
    timer: input.timer,
    pulling: false,
    settled: false,
    released,
    release: () => {
      gate.release();
    },
  };
}

function settle(
  pending: Map<string, Pending>,
  ticket: Pending,
  result: IngestResult<ExtractedPage>,
): void {
  if (ticket.settled) {
    return;
  }
  ticket.settled = true;
  pending.delete(ticket.requestId);
  clearTimeout(ticket.timer);
  ticket.release();
  ticket.resolve(result);
}

function uniqueRequestId(
  used: Set<string>,
  nextRequestId: () => string,
  usedLimit: number,
): string {
  for (let step = 0; step < 8; step += 1) {
    const requestId = nextRequestId();
    if (requestId.length > 0 && !used.has(requestId)) {
      rememberUsed(used, requestId, usedLimit);
      return requestId;
    }
  }
  const fallback = randomUUID();
  rememberUsed(used, fallback, usedLimit);
  return fallback;
}

function rememberUsed(
  used: Set<string>,
  requestId: string,
  usedLimit: number,
): void {
  used.add(requestId);
  while (used.size > usedLimit) {
    const oldest = used.values().next().value;
    if (oldest === undefined) {
      return;
    }
    used.delete(oldest);
  }
}

function validExtract(
  input: { readonly documentId: string; readonly page: number },
  documentExists: ((documentId: string) => boolean) | undefined,
): boolean {
  if (!DOCUMENT_ID.test(input.documentId) || !isPage(input.page)) {
    return false;
  }
  return documentExists === undefined || documentExists(input.documentId);
}

type SubmitView =
  | {
      readonly ok: true;
      readonly requestId: string;
      readonly documentId: string;
      readonly page: number;
      readonly pageCount: number;
      readonly assetId: string;
      readonly mimeType: "image/png" | "image/jpeg";
      readonly textLayer: PageTextLayerExtract["textLayer"];
      readonly glyphs: PageTextLayerExtract["glyphs"];
    }
  | {
      readonly ok: false;
      readonly requestId: string;
      readonly documentId: string;
      readonly page: number;
      readonly code: string;
    };

function readSubmit(payload: unknown): SubmitView | null {
  if (!isRecord(payload) || hasForbiddenImageField(payload)) {
    return null;
  }
  const requestId = text(payload.requestId);
  const documentId = text(payload.documentId);
  const page = payload.page;
  if (
    requestId === undefined ||
    documentId === undefined ||
    !DOCUMENT_ID.test(documentId) ||
    !isPage(page)
  ) {
    return null;
  }
  if (payload.ok === true) {
    return successSubmit(payload, requestId, documentId, page);
  }
  if (payload.ok === false && typeof payload.code === "string") {
    return {
      ok: false,
      requestId,
      documentId,
      page,
      code: payload.code,
    };
  }
  return null;
}

function successSubmit(
  payload: Record<string, unknown>,
  requestId: string,
  documentId: string,
  page: number,
): SubmitView | null {
  const pageCount = payload.pageCount;
  const assetId = text(payload.assetId);
  const mimeType = mimeOf(payload.mimeType);
  const textLayer = layerOf(payload.textLayer);
  const glyphs = glyphList(payload.glyphs);
  if (
    !isPage(pageCount) ||
    assetId === undefined ||
    !ASSET_ID.test(assetId) ||
    mimeType === undefined ||
    textLayer === undefined ||
    glyphs === undefined
  ) {
    return null;
  }
  return {
    ok: true,
    requestId,
    documentId,
    page,
    pageCount,
    assetId,
    mimeType,
    textLayer,
    glyphs,
  };
}

function extractedOf(
  parsed: Extract<SubmitView, { ok: true }>,
  bytes: Uint8Array,
): ExtractedPage {
  return {
    page: parsed.page,
    image: {
      page: parsed.page,
      mimeType: parsed.mimeType,
      bytes,
    },
    textLayer: {
      page: parsed.page,
      textLayer: parsed.textLayer,
      glyphs: parsed.glyphs,
    },
  };
}

function hasForbiddenImageField(payload: Record<string, unknown>): boolean {
  return (
    "bytes" in payload ||
    "dataUrl" in payload ||
    "path" in payload ||
    "filePath" in payload
  );
}

function glyphList(value: unknown): PageTextLayerExtract["glyphs"] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const glyphs: PageTextLayerExtract["glyphs"][number][] = [];
  for (const item of value) {
    const glyph = glyphOf(item);
    if (glyph === undefined) {
      return undefined;
    }
    glyphs.push(glyph);
  }
  return glyphs;
}

function glyphOf(
  value: unknown,
): PageTextLayerExtract["glyphs"][number] | undefined {
  if (!isRecord(value) || typeof value.text !== "string") {
    return undefined;
  }
  const bbox = bboxOf(value.bbox);
  return bbox === undefined ? undefined : { text: value.text, bbox };
}

function bboxOf(
  value: unknown,
): PageTextLayerExtract["glyphs"][number]["bbox"] | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const x = value.x;
  const y = value.y;
  const width = value.width;
  const height = value.height;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof width !== "number" ||
    typeof height !== "number"
  ) {
    return undefined;
  }
  return { x, y, width, height };
}

function mapExtractFailure(
  code: string,
): "cancelled" | "rejected" | "not_found" {
  if (code === "cancelled") {
    return "cancelled";
  }
  if (code === "not_found") {
    return "not_found";
  }
  return "rejected";
}

function mimeOf(value: unknown): "image/png" | "image/jpeg" | undefined {
  return value === "image/png" || value === "image/jpeg" ? value : undefined;
}

function layerOf(
  value: unknown,
): PageTextLayerExtract["textLayer"] | undefined {
  return value === "trusted" || value === "untrusted" || value === "none"
    ? value
    : undefined;
}

function fail(
  code: "cancelled" | "rejected" | "not_found",
): IngestResult<ExtractedPage> {
  return { ok: false, error: { code, retryable: false } };
}

function ipcFail(code: string): unknown {
  return { ok: false, error: { code, retryable: false } };
}

function isPage(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAbortSignal(signal: IngestCancel): signal is AbortSignal {
  return "addEventListener" in signal;
}
