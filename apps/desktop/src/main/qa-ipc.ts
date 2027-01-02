import type { createQaMain } from "@oi/feature-qa/adapters";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";

type QaMain = ReturnType<typeof createQaMain>;

type QaResult = {
  readonly ok: boolean;
  readonly value?: unknown;
  readonly error?: { readonly code: string };
};

export function qaCommandHandlers(
  main: QaMain,
): ReadonlyMap<string, IpcCommandHandler> {
  return new Map<string, IpcCommandHandler>([
    [
      "qa.listSessions",
      async (payload) => mapQa(await main.listSessions(documentIdOf(payload))),
    ],
    [
      "qa.getSession",
      async (payload) => mapQa(await main.getSession(sessionIdOf(payload))),
    ],
    ["qa.ask", async (payload) => mapQa(await main.ask(asAsk(payload)))],
    [
      "qa.cancel",
      async (payload) => mapQa(await main.cancelAsk(jobIdOf(payload))),
    ],
    [
      "qa.getSnapshot",
      async (payload) => mapQa(await main.getSnapshot(asSnapshot(payload))),
    ],
  ]);
}

export function unavailableQaHandlers(): ReadonlyMap<
  string,
  IpcCommandHandler
> {
  const threw: IpcCommandHandler = () =>
    Promise.resolve({
      ok: false,
      error: { code: "handler_threw", retryable: true },
    });
  return new Map([
    ["qa.listSessions", threw],
    ["qa.getSession", threw],
    ["qa.ask", threw],
    ["qa.cancel", threw],
    ["qa.getSnapshot", threw],
  ]);
}

function mapQa(result: QaResult): unknown {
  if (result.ok) {
    return { ok: true, value: result.value };
  }
  const code = result.error?.code ?? "handler_threw";
  if (code === "invalid_request") {
    return { ok: false, error: { code: "invalid_payload", retryable: false } };
  }
  if (code === "handler_threw") {
    return { ok: false, error: { code, retryable: true } };
  }
  return { ok: false, error: { code, retryable: false } };
}

function documentIdOf(payload: unknown): string {
  return textField(payload, "documentId");
}

function sessionIdOf(payload: unknown): string {
  return textField(payload, "sessionId");
}

function jobIdOf(payload: unknown): string {
  return textField(payload, "jobId");
}

function asAsk(payload: unknown): Parameters<QaMain["ask"]>[0] {
  return payload as Parameters<QaMain["ask"]>[0];
}

function asSnapshot(payload: unknown): Parameters<QaMain["getSnapshot"]>[0] {
  return payload as Parameters<QaMain["getSnapshot"]>[0];
}

function textField(payload: unknown, key: string): string {
  if (typeof payload !== "object" || payload === null || !(key in payload)) {
    return "";
  }
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}
