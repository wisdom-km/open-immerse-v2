import type { IpcCommandHandler } from "./ipc/ipc-router.js";

export type TermsApi = {
  getTerms: (documentId: string) => Promise<ResultLike>;
  answer: (
    documentId: string,
    decision: "cancel" | "once" | "always_vendor",
  ) => Promise<ResultLike>;
  retry: (documentId: string) => Promise<ResultLike>;
  cancel: (documentId: string, jobId: string) => Promise<ResultLike>;
  listGlossary: (documentId: string) => Promise<ResultLike>;
  addGlossary: (entry: {
    source: string;
    target: string;
    note?: string;
  }) => Promise<ResultLike>;
  updateGlossary: (entry: {
    source: string;
    target: string;
    note?: string;
  }) => Promise<ResultLike>;
  deleteGlossary: (source: string) => Promise<ResultLike>;
};

type ResultLike = {
  readonly ok: boolean;
  readonly value?: unknown;
  readonly error?: { readonly code: string };
};

export function termsCommandHandlers(
  api: TermsApi,
): ReadonlyMap<string, IpcCommandHandler> {
  const commands = new Map<string, IpcCommandHandler>();
  commands.set("terms.get", (payload) =>
    callDocument(payload, (documentId) => api.getTerms(documentId)),
  );
  commands.set("terms.answerExtractionConsent", (payload) =>
    answer(api, payload),
  );
  commands.set("terms.retry", (payload) =>
    callDocument(payload, (documentId) => api.retry(documentId)),
  );
  commands.set("terms.cancelExtraction", (payload) => cancel(api, payload));
  commands.set("terms.listGlossary", (payload) =>
    callDocument(payload, (documentId) => api.listGlossary(documentId)),
  );
  commands.set("terms.addGlossaryEntry", (payload) => add(api, payload));
  commands.set("terms.updateGlossaryEntry", (payload) => update(api, payload));
  commands.set("terms.deleteGlossaryEntry", (payload) => remove(api, payload));
  return commands;
}

async function callDocument(
  payload: unknown,
  run: (documentId: string) => Promise<ResultLike>,
): Promise<unknown> {
  const documentId = documentField(payload);
  if (documentId === undefined) {
    return invalidPayload();
  }
  return asIpc(await run(documentId));
}

async function cancel(api: TermsApi, payload: unknown): Promise<unknown> {
  if (!isRecord(payload) || typeof payload.documentId !== "string") {
    return invalidPayload();
  }
  if (payload.documentId.length === 0 || typeof payload.jobId !== "string") {
    return invalidPayload();
  }
  if (payload.jobId.length === 0) {
    return invalidPayload();
  }
  return asIpc(await api.cancel(payload.documentId, payload.jobId));
}

async function answer(api: TermsApi, payload: unknown): Promise<unknown> {
  if (!isRecord(payload) || typeof payload.documentId !== "string") {
    return invalidPayload();
  }
  if (
    payload.decision !== "cancel" &&
    payload.decision !== "once" &&
    payload.decision !== "always_vendor"
  ) {
    return invalidPayload();
  }
  return asIpc(await api.answer(payload.documentId, payload.decision));
}

async function add(api: TermsApi, payload: unknown): Promise<unknown> {
  const entry = entryOf(payload);
  if (entry === undefined) {
    return invalidPayload();
  }
  return asIpc(await api.addGlossary(entry));
}

async function update(api: TermsApi, payload: unknown): Promise<unknown> {
  const entry = entryOf(payload);
  if (entry === undefined) {
    return invalidPayload();
  }
  return asIpc(await api.updateGlossary(entry));
}

async function remove(api: TermsApi, payload: unknown): Promise<unknown> {
  if (!isRecord(payload) || typeof payload.source !== "string") {
    return invalidPayload();
  }
  if (payload.source.length === 0) {
    return invalidPayload();
  }
  return asIpc(await api.deleteGlossary(payload.source));
}

function asIpc(result: ResultLike): unknown {
  if (result.ok) {
    return { ok: true, value: result.value };
  }
  const code = result.error?.code;
  if (code === undefined) {
    return { ok: false, error: { code: "handler_threw", retryable: true } };
  }
  if (code === "invalid_entry") {
    return invalidPayload();
  }
  return { ok: false, error: { code, retryable: false } };
}

function documentField(payload: unknown): string | undefined {
  if (!isRecord(payload) || typeof payload.documentId !== "string") {
    return undefined;
  }
  return payload.documentId.length > 0 ? payload.documentId : undefined;
}

function entryOf(
  payload: unknown,
): { source: string; target: string; note?: string } | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  if (typeof payload.source !== "string" || payload.source.length === 0) {
    return undefined;
  }
  if (typeof payload.target !== "string" || payload.target.length === 0) {
    return undefined;
  }
  if (payload.note !== undefined && typeof payload.note !== "string") {
    return undefined;
  }
  return {
    source: payload.source,
    target: payload.target,
    ...(payload.note === undefined ? {} : { note: payload.note }),
  };
}

function invalidPayload(): unknown {
  return { ok: false, error: { code: "invalid_payload", retryable: false } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
