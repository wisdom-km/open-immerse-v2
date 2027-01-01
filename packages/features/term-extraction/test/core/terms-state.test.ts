import { parseJobId } from "@oi/contracts";
import { expect, it } from "vitest";

import { decideTermsState, termsStatusNames } from "../../src/pure.js";

const savedTerm = {
  termId: "t1",
  surface: "attention",
  variants: [] as string[],
  translation: "注意力",
  keepOriginal: false,
  firstOccurrence: { page: 1, blockId: "b1", sourceBlockId: "sb1" },
  occurrences: 1,
  inGlossary: false,
  domain: null,
};

const quote = {
  vendorId: "openai",
  model: "gpt-4.1",
  sends: "text_layer_only" as const,
  estRequests: 1,
  estTokens: 10,
  estCost: "unknown" as const,
  perPaperCap: null,
  monthRemaining: null,
  wouldExceed: null,
};

it("exposes the nine contract statuses", () => {
  expect(termsStatusNames()).toEqual([
    "not_configured",
    "needs_consent",
    "blocked_budget",
    "declined",
    "idle",
    "extracting",
    "ready",
    "no_text_layer",
    "failed",
  ]);
});

it("returns needs_consent when configured and a quote is available", () => {
  const state = decideTermsState({
    configured: true,
    hasTextLayer: true,
    storedStatus: "idle",
    quote,
    jobId: null,
    pagesDone: 0,
    pagesTotal: 1,
    spent: "unknown",
    terms: [],
    failureKind: null,
    extractorVersion: null,
    consentGranted: false,
  });
  expect(state.status).toBe("needs_consent");
});

it("returns idle instead of needs_consent when long-term consent is granted", () => {
  const state = decideTermsState({
    configured: true,
    hasTextLayer: true,
    storedStatus: "idle",
    quote,
    jobId: null,
    pagesDone: 0,
    pagesTotal: 1,
    spent: "unknown",
    terms: [],
    failureKind: null,
    extractorVersion: null,
    consentGranted: true,
  });
  expect(state.status).toBe("idle");
});

it("keeps saved terms when the extractor is not configured", () => {
  const state = decideTermsState({
    configured: false,
    hasTextLayer: true,
    storedStatus: "idle",
    quote: null,
    jobId: null,
    pagesDone: 0,
    pagesTotal: 1,
    spent: "unknown",
    terms: [savedTerm],
    failureKind: null,
    extractorVersion: null,
    consentGranted: false,
  });
  expect(state).toEqual({ status: "not_configured", terms: [savedTerm] });
});

it("returns declined with saved terms after the user cancels", () => {
  const state = decideTermsState({
    configured: true,
    hasTextLayer: true,
    storedStatus: "declined",
    quote,
    jobId: null,
    pagesDone: 0,
    pagesTotal: 1,
    spent: "unknown",
    terms: [savedTerm],
    failureKind: null,
    extractorVersion: null,
    consentGranted: false,
  });
  expect(state).toEqual({ status: "declined", terms: [savedTerm] });
});

it("returns extracting with the branded job id", () => {
  const job = parseJobId("job-1");
  expect(job.ok).toBe(true);
  if (!job.ok) {
    return;
  }
  const state = decideTermsState({
    configured: true,
    hasTextLayer: true,
    storedStatus: "extracting",
    quote: null,
    jobId: job.value,
    pagesDone: 1,
    pagesTotal: 2,
    spent: 8,
    terms: [],
    failureKind: null,
    extractorVersion: null,
    consentGranted: true,
  });
  expect(state.status).toBe("extracting");
});
