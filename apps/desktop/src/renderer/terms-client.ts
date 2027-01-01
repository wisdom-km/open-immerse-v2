import type { TermsClient } from "@oi/feature-term-extraction/ui";

const missing = {
  ok: false as const,
  error: { code: "handler_threw" as const, retryable: true as const },
};

export async function cancelDesktopExtraction(input: {
  readonly documentId: string;
  readonly jobId: string;
}): Promise<{ readonly ok: boolean }> {
  const terms = readWindowTerms();
  if (terms === undefined) {
    return missing;
  }
  return terms.cancelExtraction(input);
}

export function desktopTermsClient(): TermsClient {
  return {
    get(input) {
      return callTerms((terms) => terms.get(input));
    },
    answerExtractionConsent(input) {
      return callTerms((terms) => terms.answerExtractionConsent(input));
    },
    retry(input) {
      return callTerms((terms) => terms.retry(input));
    },
    cancelExtraction(input) {
      return callTerms((terms) => terms.cancelExtraction(input));
    },
    listGlossary(input) {
      return callTerms((terms) => terms.listGlossary(input));
    },
    addGlossaryEntry(input) {
      return callTerms((terms) => terms.addGlossaryEntry(input));
    },
    updateGlossaryEntry(input) {
      return callTerms((terms) => terms.updateGlossaryEntry(input));
    },
    deleteGlossaryEntry(input) {
      return callTerms((terms) => terms.deleteGlossaryEntry(input));
    },
    onChanged(listener) {
      const terms = readTermsOi();
      if (terms === undefined) {
        return () => undefined;
      }
      return terms.onChanged(listener);
    },
  };
}

function callTerms<T>(read: (terms: TermsClient) => Promise<T>): Promise<T> {
  const terms = readTermsOi();
  if (terms === undefined) {
    return Promise.resolve(missing as T);
  }
  return read(terms);
}

function readTermsOi(): TermsClient | undefined {
  const host = window as unknown as {
    oi?: { readonly terms?: TermsClient };
  };
  return host.oi?.terms;
}

function readWindowTerms():
  | {
      cancelExtraction(input: {
        readonly documentId: string;
        readonly jobId: string;
      }): Promise<{ readonly ok: boolean }>;
    }
  | undefined {
  const host = window as unknown as {
    oi?: {
      readonly terms?: {
        cancelExtraction(input: {
          readonly documentId: string;
          readonly jobId: string;
        }): Promise<{ readonly ok: boolean }>;
      };
    };
  };
  return host.oi?.terms;
}
