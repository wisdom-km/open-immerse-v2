import { parseJobId } from "@oi/contracts";
import { expect, it } from "vitest";

import { decideTermsState, termsStatusNames } from "../../src/pure.js";

it("exposes the eight contract statuses", () => {
  expect(termsStatusNames()).toEqual([
    "not_configured",
    "needs_consent",
    "blocked_budget",
    "declined",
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
    quote: {
      vendorId: "openai",
      model: "gpt-4.1",
      sends: "text_layer_only",
      estRequests: 1,
      estTokens: 10,
      estCost: "unknown",
      perPaperCap: null,
      monthRemaining: null,
      wouldExceed: null,
    },
    jobId: null,
    pagesDone: 0,
    pagesTotal: 1,
    spent: "unknown",
    terms: [],
    failureKind: null,
    extractorVersion: null,
  });
  expect(state.status).toBe("needs_consent");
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
  });
  expect(state.status).toBe("extracting");
});
