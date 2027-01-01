import type {
  DocTerm,
  JobId,
  TermExtractionQuote,
  TermsState,
} from "@oi/contracts";

import { quoteBlocksExtraction } from "./extraction-quote.js";
import type { TermFailureKind } from "./failure-kind.js";
import { EXTRACTOR_VERSION } from "./versions.js";

export type StoredTermsStatus =
  | "idle"
  | "declined"
  | "extracting"
  | "ready"
  | "failed"
  | "no_text_layer";

export type TermsStateFacts = Readonly<{
  configured: boolean;
  hasTextLayer: boolean;
  storedStatus: StoredTermsStatus;
  quote: TermExtractionQuote | null;
  jobId: JobId | null;
  pagesDone: number;
  pagesTotal: number;
  spent: number | "unknown";
  terms: readonly DocTerm[];
  failureKind: TermFailureKind | null;
  extractorVersion: string | null;
  consentGranted: boolean;
}>;

const STATUSES = [
  "not_configured",
  "needs_consent",
  "blocked_budget",
  "declined",
  "idle",
  "extracting",
  "ready",
  "no_text_layer",
  "failed",
] as const;

export type TermsStatusName = (typeof STATUSES)[number];

export function termsStatusNames(): readonly TermsStatusName[] {
  return STATUSES;
}

/** 由已保存事实算出契约状态。不发请求。 */
export function decideTermsState(facts: TermsStateFacts): TermsState {
  const terms = [...facts.terms];
  if (!facts.hasTextLayer || facts.storedStatus === "no_text_layer") {
    return { status: "no_text_layer", terms };
  }
  if (!facts.configured) {
    return { status: "not_configured", terms };
  }
  if (facts.storedStatus === "declined") {
    return { status: "declined", terms };
  }
  if (facts.storedStatus === "extracting" && facts.jobId !== null) {
    return {
      status: "extracting",
      jobId: facts.jobId,
      pagesDone: facts.pagesDone,
      pagesTotal: facts.pagesTotal,
      spent: facts.spent,
      terms,
    };
  }
  if (facts.storedStatus === "ready") {
    return {
      status: "ready",
      terms,
      extractorVersion: facts.extractorVersion ?? EXTRACTOR_VERSION,
    };
  }
  if (facts.storedStatus === "failed") {
    return {
      status: "failed",
      failureKind: facts.failureKind ?? "model_error",
      terms,
    };
  }
  return decideIdleGate(facts, terms);
}

function decideIdleGate(facts: TermsStateFacts, terms: DocTerm[]): TermsState {
  if (facts.quote === null) {
    return { status: "not_configured", terms };
  }
  if (quoteBlocksExtraction(facts.quote)) {
    return { status: "blocked_budget", quote: facts.quote, terms };
  }
  if (facts.consentGranted) {
    return { status: "idle", terms };
  }
  return { status: "needs_consent", quote: facts.quote, terms };
}

export function canStartExtraction(state: TermsState): boolean {
  return (
    state.status === "needs_consent" ||
    state.status === "idle" ||
    state.status === "declined" ||
    state.status === "failed" ||
    state.status === "blocked_budget"
  );
}
