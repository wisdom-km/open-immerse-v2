import {
  docTermSchema,
  glossaryEntrySchema,
  termsStateSchema,
} from "@oi/contracts";
import { Value } from "@sinclair/typebox/value";
import { expect, it } from "vitest";

import {
  DOCUMENT_ID,
  refusingBudget,
  setup,
  termJson,
} from "../../src/testing/index.js";

it("AC-74 extracts terms after consent and validates the terms state schema", async () => {
  const env = setup();
  const before = await env.getTerms(DOCUMENT_ID);
  expect(before.ok && before.value.status).toBe("needs_consent");
  const answered = await env.answer(DOCUMENT_ID, "once");
  expect(answered.ok).toBe(true);
  if (!answered.ok) {
    return;
  }
  expect(answered.value.status).toBe("ready");
  expect(Value.Check(termsStateSchema, answered.value)).toBe(true);
  if (answered.value.status === "ready") {
    for (const term of answered.value.terms) {
      expect(Value.Check(docTermSchema, term)).toBe(true);
    }
  }
  expect(env.provider.calls).toHaveLength(2);
  expect(env.budget.reserves[0]?.capability).toBe("term-extraction");
  expect(env.budget.reserves[0]?.documentId).toBe(DOCUMENT_ID);
  expect(env.events.payloads.length).toBeGreaterThan(0);
  const changed = env.events.payloads.at(-1) as {
    documentId: string;
    state: unknown;
  };
  expect(changed.documentId).toBe(DOCUMENT_ID);
  expect(Value.Check(termsStateSchema, changed.state)).toBe(true);
});

it("sends zero provider requests when extraction consent is cancelled", async () => {
  const env = setup();
  const answered = await env.answer(DOCUMENT_ID, "cancel");
  expect(answered.ok && answered.value.status).toBe("declined");
  expect(env.provider.calls).toHaveLength(0);
  expect(env.budget.reserves).toHaveLength(0);
});

it("sends zero provider requests when egress is refused", async () => {
  const env = setup({ egress: "refused" });
  const answered = await env.answer(DOCUMENT_ID, "once");
  expect(answered).toEqual({ ok: false, error: { code: "egress_refused" } });
  expect(env.provider.calls).toHaveLength(0);
});

it("sends zero provider requests when the budget gate refuses", async () => {
  const env = setup({ budgetRefuse: refusingBudget() });
  const answered = await env.answer(DOCUMENT_ID, "once");
  expect(answered).toEqual({
    ok: false,
    error: { code: "budget_exhausted" },
  });
  expect(env.provider.calls).toHaveLength(0);
});

it("sends zero provider requests when the quote would exceed the paper cap", async () => {
  const env = setup({
    quotes: {
      estCost: 9,
      perPaperCap: 1,
      monthRemaining: 10,
    },
  });
  const state = await env.getTerms(DOCUMENT_ID);
  expect(state.ok && state.value.status).toBe("blocked_budget");
  const answered = await env.answer(DOCUMENT_ID, "once");
  expect(answered).toEqual({
    ok: false,
    error: { code: "budget_exhausted" },
  });
  expect(env.provider.calls).toHaveLength(0);
});

it("keeps completed pages and skips them on retry", async () => {
  const failPage2 = { value: true };
  const env = setup({
    script: (request) => {
      if (failPage2.value && request.prompt.user.includes("page: 2")) {
        return {
          ok: false,
          error: { kind: "timeout", retryable: true, retryAfterMs: null },
        };
      }
      return { ok: true, text: termJson("attention", "注意力") };
    },
  });
  const first = await env.answer(DOCUMENT_ID, "once");
  expect(first.ok && first.value.status).toBe("failed");
  expect(env.provider.calls).toHaveLength(2);
  env.provider.calls.splice(0, env.provider.calls.length);
  failPage2.value = false;
  const retried = await env.retry(DOCUMENT_ID);
  expect(retried.ok).toBe(true);
  if (retried.ok) {
    expect(retried.value.jobId.length).toBeGreaterThan(0);
  }
  expect(env.provider.calls).toHaveLength(1);
  expect(env.provider.calls[0]?.prompt.user).toContain("page: 2");
  const ready = await env.getTerms(DOCUMENT_ID);
  expect(ready.ok && ready.value.status).toBe("ready");
});

it("keeps extracted terms when a later page is cancelled", async () => {
  const signal = { aborted: false };
  const env = setup({
    script: (request) => {
      if (request.prompt.user.includes("page: 1")) {
        signal.aborted = true;
      }
      return { ok: true, text: termJson("attention", "注意力") };
    },
  });
  const answered = await env.answer(DOCUMENT_ID, "once", signal);
  expect(answered.ok).toBe(true);
  if (!answered.ok) {
    return;
  }
  expect(answered.value.status).toBe("declined");
  if (answered.value.status === "declined") {
    expect(answered.value.terms.length).toBeGreaterThan(0);
  }
  expect(env.provider.calls).toHaveLength(1);
});

it("returns idle on getTerms after always_vendor consent without prompting again", async () => {
  const env = setup();
  env.store.addAlwaysVendor("openai");
  const state = await env.getTerms(DOCUMENT_ID);
  expect(state.ok && state.value.status).toBe("idle");
  expect(env.provider.calls).toHaveLength(0);
});

it("does not re-prompt after cancel and stays declined until the user starts extraction", async () => {
  const env = setup();
  const cancelled = await env.answer(DOCUMENT_ID, "cancel");
  expect(cancelled.ok && cancelled.value.status).toBe("declined");
  const again = await env.getTerms(DOCUMENT_ID);
  expect(again.ok && again.value.status).toBe("declined");
  expect(env.provider.calls).toHaveLength(0);
});

it("keeps saved terms when the extractor is not configured", async () => {
  const env = setup({ configured: false });
  env.store.writeDocument({
    documentId: DOCUMENT_ID,
    status: "ready",
    jobId: null,
    pagesDone: 1,
    pagesTotal: 1,
    spent: 8,
    failureKind: null,
    extractorVersion: "oi-terms/1",
    consent: "once",
    completedPages: [1],
    terms: [
      {
        termId: "t_1",
        surface: "attention",
        variants: [],
        translation: "注意力",
        keepOriginal: false,
        firstOccurrence: { page: 1, blockId: "b1", sourceBlockId: "sb1" },
        occurrences: 1,
        inGlossary: false,
        domain: null,
      },
    ],
  });
  const state = await env.getTerms(DOCUMENT_ID);
  expect(state.ok && state.value.status).toBe("not_configured");
  if (state.ok && state.value.status === "not_configured") {
    expect(state.value.terms[0]?.surface).toBe("attention");
  }
});

it("dedupes the same term across pages", async () => {
  const env = setup({
    script: { ok: true, text: termJson("Attention", "注意力") },
  });
  const answered = await env.answer(DOCUMENT_ID, "always_vendor");
  expect(answered.ok && answered.value.status).toBe("ready");
  if (answered.ok && answered.value.status === "ready") {
    expect(answered.value.terms).toHaveLength(1);
    expect(answered.value.terms[0]?.occurrences).toBe(2);
  }
});

it("returns not_found when the document text layer is missing", async () => {
  const env = setup();
  const missing = await env.getTerms("cd".repeat(32));
  expect(missing).toEqual({ ok: false, error: { code: "not_found" } });
});

it("returns no_text_layer when every page is empty", async () => {
  const env = setup({
    pages: [{ page: 1, blockId: "b1", sourceBlockId: "sb1", text: "   " }],
  });
  const state = await env.getTerms(DOCUMENT_ID);
  expect(state.ok && state.value.status).toBe("no_text_layer");
});

it("validates glossary list schema after a library write", async () => {
  const env = setup();
  await env.addGlossary({ source: "attention", target: "注意力" });
  const listed = await env.listGlossary(DOCUMENT_ID);
  expect(listed.ok).toBe(true);
  if (listed.ok) {
    for (const entry of listed.value) {
      expect(Value.Check(glossaryEntrySchema, entry)).toBe(true);
    }
  }
});
