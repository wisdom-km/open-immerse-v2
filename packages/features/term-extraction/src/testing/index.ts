export { createMemoryTermStore } from "./memory-term-store.js";
export { createFakeTermExtractionProvider } from "./fake-term-provider.js";
export type { FakeTermScript } from "./fake-term-provider.js";
export { createFakeBudgetGate, refusingBudget } from "./fake-budget-gate.js";
export type { FakeBudgetGate } from "./fake-budget-gate.js";
export {
  createFakeEgress,
  createFixedClock,
  createFixedConfig,
  createFixedQuotes,
  createMemoryTextLayer,
  createRecordingConsent,
  createRecordingEvents,
  createSequentialJobIds,
} from "./fakes.js";
export { DOCUMENT_ID, PAGE_TEXT, setup, termJson } from "./term-harness.js";
