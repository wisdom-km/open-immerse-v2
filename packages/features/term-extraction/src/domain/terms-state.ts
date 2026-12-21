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
}>;

const STATUSES = [
  "not_configured",
  "needs_consent",
  "blocked_budget",
  "declined",
  "extracting",
  "ready",
  "no_text_layer",
  "failed",
] as const;

export type TermsStatusName = (typeof STATUSES)[number];

export function termsStatusNames(): readonly TermsStatusName[] {
  return STATUSES;
}

/** 由已保存事实算出契约 8 态。不发请求。 */
export function decideTermsState(facts: TermsStateFacts): TermsState {
  if (!facts.hasTextLayer || facts.storedStatus === "no_text_layer") {
    return { status: "no_text_layer" };
  }
  if (!facts.configured) {
    return { status: "not_configured" };
  }
  if (facts.storedStatus === "declined") {
    return { status: "declined" };
  }
  if (facts.storedStatus === "extracting" && facts.jobId !== null) {
    return {
      status: "extracting",
      jobId: facts.jobId,
      pagesDone: facts.pagesDone,
      pagesTotal: facts.pagesTotal,
      spent: facts.spent,
      terms: [...facts.terms],
    };
  }
  if (facts.storedStatus === "ready") {
    return {
      status: "ready",
      terms: [...facts.terms],
      extractorVersion: facts.extractorVersion ?? EXTRACTOR_VERSION,
    };
  }
  if (facts.storedStatus === "failed") {
    return {
      status: "failed",
      failureKind: facts.failureKind ?? "model_error",
      terms: [...facts.terms],
    };
  }
  if (facts.quote !== null && quoteBlocksExtraction(facts.quote)) {
    return { status: "blocked_budget", quote: facts.quote };
  }
  if (facts.quote !== null) {
    return { status: "needs_consent", quote: facts.quote };
  }
  return { status: "not_configured" };
}

export function canStartExtraction(state: TermsState): boolean {
  return (
    state.status === "needs_consent" ||
    state.status === "declined" ||
    state.status === "failed" ||
    state.status === "blocked_budget"
  );
}
