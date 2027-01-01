import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import type { IpcCommandDescriptor } from "../src/ipc/descriptor.js";
import {
  addGlossaryEntry,
  answerExtractionConsent,
  cancelExtraction,
  deleteGlossaryEntry,
  getTerms,
  listGlossary,
  onTermsChanged,
  retryExtraction,
  termsIpc,
  updateGlossaryEntry,
  type TermsChannel,
} from "../src/ipc/terms.js";
import { termsIpc as exportedTermsIpc } from "../src/index.js";
import {
  docTermSchema,
  glossaryAddResultSchema,
  glossaryEntrySchema,
  termExtractionQuoteSchema,
  termsStateSchema,
} from "../src/terms.js";

const documentId = "ab".repeat(32);

const quote = {
  vendorId: "openai",
  model: "gpt-4.1",
  sends: "text_layer_only",
  estRequests: 2,
  estTokens: 800,
  estCost: "unknown",
  perPaperCap: null,
  monthRemaining: 12,
  wouldExceed: null,
} as const;

const term = {
  termId: "t1",
  surface: "attention",
  variants: ["attentions"],
  translation: "注意力",
  keepOriginal: false,
  firstOccurrence: { page: 1, blockId: "b1", sourceBlockId: "sb1" },
  occurrences: 3,
  inGlossary: false,
  domain: { id: "ai", name: "人工智能", source: "llm" },
} as const;

it("exposes every terms descriptor after desktop wiring", () => {
  for (const descriptor of termsIpc) {
    expect(descriptor.expose).toBe(true);
  }
  expect(exportedTermsIpc).toBe(termsIpc);
});

it("lists the M4 terms channels", () => {
  expectTypeOf<TermsChannel>().toEqualTypeOf<
    | "terms.get"
    | "terms.answerExtractionConsent"
    | "terms.retry"
    | "terms.cancelExtraction"
    | "terms.listGlossary"
    | "terms.addGlossaryEntry"
    | "terms.updateGlossaryEntry"
    | "terms.deleteGlossaryEntry"
    | "terms.onChanged"
  >();
  expect(termsIpc.map((descriptor) => descriptor.channel)).toEqual([
    "terms.get",
    "terms.answerExtractionConsent",
    "terms.retry",
    "terms.cancelExtraction",
    "terms.listGlossary",
    "terms.addGlossaryEntry",
    "terms.updateGlossaryEntry",
    "terms.deleteGlossaryEntry",
    "terms.onChanged",
  ]);
});

it("matches command descriptor shapes", () => {
  for (const descriptor of [
    getTerms,
    answerExtractionConsent,
    retryExtraction,
    cancelExtraction,
    listGlossary,
    addGlossaryEntry,
    updateGlossaryEntry,
    deleteGlossaryEntry,
  ]) {
    expectTypeOf(descriptor).toExtend<IpcCommandDescriptor>();
  }
});

it("accepts a glossary entry and rejects a path field", () => {
  expect(
    Value.Check(glossaryEntrySchema, {
      source: "attention",
      target: "注意力",
    }),
  ).toBe(true);
  expect(
    Value.Check(glossaryEntrySchema, {
      source: "attention",
      target: "注意力",
      note: "Vaswani",
    }),
  ).toBe(true);
  expect(
    Value.Check(addGlossaryEntry.request, {
      source: "attention",
      target: "注意力",
      path: "/tmp/paper.pdf",
    }),
  ).toBe(false);
});

it("returns added or conflict with the existing target", () => {
  expect(
    Value.Check(glossaryAddResultSchema, {
      kind: "added",
      entry: { source: "attention", target: "注意力" },
    }),
  ).toBe(true);
  expect(
    Value.Check(addGlossaryEntry.response, {
      kind: "conflict",
      existingTarget: "注意力",
    }),
  ).toBe(true);
  expect(
    Value.Check(addGlossaryEntry.response, {
      source: "attention",
      target: "注意力",
    }),
  ).toBe(false);
});

it("accepts glossary update and delete requests", () => {
  expect(
    Value.Check(updateGlossaryEntry.request, {
      source: "attention",
      target: "注意力机制",
    }),
  ).toBe(true);
  expect(
    Value.Check(deleteGlossaryEntry.request, { source: "attention" }),
  ).toBe(true);
  expect(
    Value.Check(deleteGlossaryEntry.request, {
      source: "attention",
      path: "/tmp/paper.pdf",
    }),
  ).toBe(false);
});

it("accepts a document term and rejects a zero occurrence count", () => {
  expect(Value.Check(docTermSchema, term)).toBe(true);
  expect(Value.Check(docTermSchema, { ...term, occurrences: 0 })).toBe(false);
});

it("keeps unknown quote cost off a zero amount", () => {
  expect(Value.Check(termExtractionQuoteSchema, quote)).toBe(true);
  expect(Value.Check(termExtractionQuoteSchema, { ...quote, estCost: 0 })).toBe(
    true,
  );
  expect(
    Value.Check(termExtractionQuoteSchema, {
      ...quote,
      sends: "text_to_translate",
    }),
  ).toBe(false);
});

it("accepts each terms state and rejects an unknown status", () => {
  expect(
    Value.Check(termsStateSchema, { status: "not_configured", terms: [term] }),
  ).toBe(true);
  expect(Value.Check(termsStateSchema, { status: "not_configured" })).toBe(
    false,
  );
  expect(
    Value.Check(termsStateSchema, {
      status: "needs_consent",
      quote,
      terms: [],
    }),
  ).toBe(true);
  expect(
    Value.Check(termsStateSchema, {
      status: "blocked_budget",
      quote,
      terms: [term],
    }),
  ).toBe(true);
  expect(
    Value.Check(termsStateSchema, { status: "declined", terms: [term] }),
  ).toBe(true);
  expect(Value.Check(termsStateSchema, { status: "idle", terms: [] })).toBe(
    true,
  );
  expect(
    Value.Check(termsStateSchema, {
      status: "extracting",
      jobId: "job-1",
      pagesDone: 1,
      pagesTotal: 4,
      spent: "unknown",
      terms: [term],
    }),
  ).toBe(true);
  expect(
    Value.Check(termsStateSchema, {
      status: "ready",
      terms: [term],
      extractorVersion: "v1",
    }),
  ).toBe(true);
  expect(
    Value.Check(termsStateSchema, { status: "no_text_layer", terms: [] }),
  ).toBe(true);
  expect(
    Value.Check(termsStateSchema, {
      status: "failed",
      failureKind: "network",
      terms: [term],
    }),
  ).toBe(true);
  expect(Value.Check(termsStateSchema, { status: "running" })).toBe(false);
});

it("accepts a get request with a document id and rejects a path", () => {
  expect(Value.Check(getTerms.request, { documentId })).toBe(true);
  expect(
    Value.Check(getTerms.request, { documentId, path: "/tmp/paper.pdf" }),
  ).toBe(false);
  expect(Value.Check(listGlossary.request, { documentId })).toBe(true);
});

it("accepts the three extraction consent decisions", () => {
  for (const decision of ["cancel", "once", "always_vendor"] as const) {
    expect(
      Value.Check(answerExtractionConsent.request, { documentId, decision }),
    ).toBe(true);
  }
  expect(
    Value.Check(answerExtractionConsent.request, {
      documentId,
      decision: "granted",
    }),
  ).toBe(false);
});

it("lists extraction gate codes on paid terms commands", () => {
  expect(retryExtraction.errors.map((error) => error.code)).toEqual([
    "not_found",
    "provider_not_configured",
    "budget_exhausted",
    "budget_cap_unset",
    "consent_required",
    "egress_refused",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ]);
  expect(getTerms.errors.map((error) => error.code)).not.toContain(
    "budget_cap_unset",
  );
});

it("carries document id and state on the change event", () => {
  expect(
    Value.Check(onTermsChanged.payload, {
      documentId,
      state: { status: "declined", terms: [] },
    }),
  ).toBe(true);
  expect(
    Value.Check(onTermsChanged.payload, {
      documentId,
      state: { status: "declined", terms: [] },
      path: "/tmp/paper.pdf",
    }),
  ).toBe(false);
});
