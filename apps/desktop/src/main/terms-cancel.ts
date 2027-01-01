import type {
  TermStore,
  TermsEventPublisher,
} from "@oi/feature-term-extraction";

type TermsState = Parameters<TermsEventPublisher["publish"]>[0]["state"];

type ResultLike = {
  readonly ok: boolean;
  readonly value?: unknown;
  readonly error?: { readonly code: string };
};

export async function cancelRunningExtraction(input: {
  readonly store: TermStore;
  readonly controllers: Map<string, AbortController>;
  readonly inflight: Map<string, Promise<unknown>>;
  readonly documentId: string;
  readonly jobId: string;
  readonly readState: (documentId: string) => Promise<ResultLike>;
  readonly publish: (documentId: string, state: TermsState) => void;
}): Promise<ResultLike> {
  const record = input.store.readDocument(input.documentId);
  if (
    record === undefined ||
    record.status !== "extracting" ||
    record.jobId !== input.jobId
  ) {
    return { ok: false, error: { code: "not_found" } };
  }
  input.controllers.get(input.documentId)?.abort();
  const pending = input.inflight.get(input.documentId);
  if (pending !== undefined) {
    await pending.catch(() => undefined);
  }
  const after = input.store.readDocument(input.documentId);
  if (after?.status === "extracting" && after.jobId === input.jobId) {
    input.store.writeDocument({
      ...after,
      status: "declined",
      failureKind: null,
      jobId: null,
    });
  }
  const state = await input.readState(input.documentId);
  if (state.ok && isTermsState(state.value)) {
    input.publish(input.documentId, state.value);
  }
  return state;
}

function isTermsState(value: unknown): value is TermsState {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    typeof value.status === "string"
  );
}
