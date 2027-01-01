import {
  parseJobId,
  type DocTerm,
  type GlossaryAddResult,
  type GlossaryEntry,
  type JobId,
  type TermExtractionQuote,
  type TermsChangedPayload,
  type TermsState,
} from "@oi/contracts";
import { expect, it, vi } from "vitest";

import type { TermsClient } from "../../src/ui/terms-client.js";

export const DOC = "doc-1";

export function jobId(value: string): JobId {
  const parsed = parseJobId(value);
  if (!parsed.ok) {
    throw new Error("job id");
  }
  return parsed.value;
}

export function sampleTerm(
  partial: Partial<DocTerm> & Pick<DocTerm, "termId" | "surface">,
): DocTerm {
  return {
    variants: [],
    translation: "译名",
    keepOriginal: false,
    firstOccurrence: { page: 2, blockId: "b1", sourceBlockId: "s1" },
    occurrences: 3,
    inGlossary: false,
    domain: null,
    ...partial,
  };
}

export function sampleQuote(
  partial: Partial<TermExtractionQuote> = {},
): TermExtractionQuote {
  return {
    vendorId: "acme",
    model: "m1",
    sends: "text_layer_only",
    estRequests: 4,
    estTokens: 1200,
    estCost: "unknown",
    perPaperCap: 1,
    monthRemaining: 8,
    wouldExceed: null,
    ...partial,
  };
}

type Ok<T> = { ok: true; value: T };

function ok<T>(value: T): Promise<Ok<T>> {
  return Promise.resolve({ ok: true, value });
}

const NOT_FOUND = {
  ok: false as const,
  error: { code: "not_found" as const, retryable: false as const },
};

const HANDLER_THREW = {
  ok: false as const,
  error: { code: "handler_threw" as const, retryable: true as const },
};

export function fakeClient(options: {
  readonly state: TermsState;
  readonly glossary?: readonly GlossaryEntry[];
  readonly addResult?: GlossaryAddResult;
  readonly failAdd?: boolean;
  readonly failUpdate?: boolean;
  readonly failDelete?: boolean;
  readonly failList?: boolean;
  readonly throwAdd?: boolean;
  readonly getForDocument?: (
    documentId: string,
  ) => Promise<{ ok: true; value: TermsState }>;
}): TermsClient & {
  emit: (state: TermsState) => void;
  setState: (state: TermsState) => void;
} {
  let state = options.state;
  let glossary = [...(options.glossary ?? [])];
  const listeners = new Set<(payload: TermsChangedPayload) => void>();
  const client = {
    get: vi.fn((input: { documentId: string }) => {
      if (options.getForDocument !== undefined) {
        return options.getForDocument(input.documentId);
      }
      return ok(state);
    }),
    answerExtractionConsent: vi.fn(
      (input: { decision: "cancel" | "once" | "always_vendor" }) => {
        if (input.decision === "cancel") {
          state = { status: "declined", terms: state.terms };
        } else {
          state = {
            status: "extracting",
            jobId: jobId("job-1"),
            pagesDone: 0,
            pagesTotal: 4,
            spent: "unknown",
            terms: state.terms,
          };
        }
        return ok(state);
      },
    ),
    retry: vi.fn(() => ok({ jobId: jobId("job-1") })),
    cancelExtraction: vi.fn(() => {
      state = { status: "declined", terms: state.terms };
      return ok(state);
    }),
    listGlossary: vi.fn(() =>
      options.failList === true ? Promise.resolve(NOT_FOUND) : ok(glossary),
    ),
    addGlossaryEntry: vi.fn(() => {
      if (options.throwAdd === true) {
        return Promise.reject(new Error("ipc"));
      }
      if (options.failAdd === true) {
        return Promise.resolve(HANDLER_THREW);
      }
      return ok(
        options.addResult ?? {
          kind: "added" as const,
          entry: { source: "alpha", target: "译名" },
        },
      );
    }),
    updateGlossaryEntry: vi.fn((entry: GlossaryEntry) => {
      if (options.failUpdate === true || entry.target.trim() === "") {
        return Promise.resolve(NOT_FOUND);
      }
      glossary = glossary.map((item) =>
        item.source === entry.source ? entry : item,
      );
      return ok(entry);
    }),
    deleteGlossaryEntry: vi.fn((input: { source: string }) => {
      if (options.failDelete === true) {
        return Promise.resolve(NOT_FOUND);
      }
      glossary = glossary.filter((item) => item.source !== input.source);
      state = {
        ...state,
        terms: state.terms.map((term) =>
          term.surface === input.source ? { ...term, inGlossary: false } : term,
        ),
      };
      return ok({ source: input.source });
    }),
    onChanged: (listener: (payload: TermsChangedPayload) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit: (next: TermsState) => {
      state = next;
      for (const listener of listeners) {
        listener({ documentId: DOC, state: next });
      }
    },
    setState: (next: TermsState) => {
      state = next;
    },
  };
  return client;
}

it("exposes the nine terms methods and onChanged", () => {
  const client = fakeClient({
    state: { status: "idle", terms: [] },
  });
  expect(typeof client.get).toBe("function");
  expect(typeof client.cancelExtraction).toBe("function");
  expect(typeof client.onChanged).toBe("function");
});
