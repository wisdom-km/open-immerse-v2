import type { BudgetRefusal, EgressDecision } from "@oi/contracts";

import {
  createAddGlossaryEntry,
  createAnswerExtractionConsent,
  createDeleteGlossaryEntry,
  createGetTerms,
  createListGlossary,
  createRetryExtraction,
  createRunDocumentExtraction,
  createUpdateGlossaryEntry,
  type QuoteLimits,
  type TermUseCaseDeps,
} from "../index.js";
import { createFakeBudgetGate } from "./fake-budget-gate.js";
import {
  createFakeTermExtractionProvider,
  type FakeTermScript,
} from "./fake-term-provider.js";
import {
  createFakeEgress,
  createFixedClock,
  createFixedConfig,
  createFixedQuotes,
  createMemoryTextLayer,
  createRecordingConsent,
  createRecordingEvents,
  createSequentialJobIds,
} from "./fakes.js";
import { createMemoryTermStore } from "./memory-term-store.js";

export const DOCUMENT_ID = "ab".repeat(32);

export const PAGE_TEXT = {
  documentId: DOCUMENT_ID,
  pages: [
    {
      page: 1,
      blockId: "b1",
      sourceBlockId: "sb1",
      text: "Attention is all you need.",
    },
    {
      page: 2,
      blockId: "b2",
      sourceBlockId: "sb2",
      text: "The transformer uses attention.",
    },
  ],
};

export function termJson(surface: string, translation: string): string {
  return JSON.stringify({
    terms: [
      {
        surface,
        variants: [],
        translation,
        keepOriginal: false,
        blockId: "b1",
        sourceBlockId: "sb1",
        definitionText: null,
        domainId: null,
        domainName: null,
      },
    ],
  });
}

export function setup(options?: {
  script?:
    | FakeTermScript
    | ((request: { prompt: { user: string } }) => FakeTermScript);
  egress?: EgressDecision;
  quotes?: QuoteLimits;
  budgetRefuse?: BudgetRefusal;
  configured?: boolean;
  pages?: typeof PAGE_TEXT.pages;
}) {
  const store = createMemoryTermStore();
  const budget = createFakeBudgetGate(
    options?.budgetRefuse === undefined
      ? undefined
      : { refuse: options.budgetRefuse },
  );
  const provider = createFakeTermExtractionProvider(
    options?.script ?? { ok: true, text: termJson("attention", "注意力") },
  );
  const events = createRecordingEvents();
  const egress = createFakeEgress(options?.egress ?? "allow");
  const deps: TermUseCaseDeps = {
    store,
    textLayer: createMemoryTextLayer([
      { documentId: DOCUMENT_ID, pages: options?.pages ?? PAGE_TEXT.pages },
    ]),
    config:
      options?.configured === false
        ? { current: () => undefined }
        : createFixedConfig({
            vendorId: "openai",
            model: "gpt-4.1",
            host: "api.openai.com",
          }),
    provider,
    budget,
    egress,
    consent: createRecordingConsent(),
    quotes: createFixedQuotes(options?.quotes),
    events,
    jobs: createSequentialJobIds(),
    clock: createFixedClock(),
  };
  return {
    deps,
    store,
    budget,
    provider,
    events,
    egress,
    getTerms: createGetTerms(deps),
    answer: createAnswerExtractionConsent(deps),
    retry: createRetryExtraction(deps),
    run: createRunDocumentExtraction(deps),
    listGlossary: createListGlossary(deps),
    addGlossary: createAddGlossaryEntry(deps),
    updateGlossary: createUpdateGlossaryEntry(deps),
    deleteGlossary: createDeleteGlossaryEntry(deps),
  };
}
