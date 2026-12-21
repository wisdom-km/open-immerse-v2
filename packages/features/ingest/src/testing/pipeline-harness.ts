import { createFakeEgressCheck } from "./fake-egress-check.js";
import { createFakePageExtractor } from "./fake-page-extractor.js";
import { createFakeRouteReader } from "./fake-route-reader.js";
import { createFakeTranslationScheduler } from "./fake-translation-scheduler.js";
import { createFakeWholePageRecognizer } from "./fake-whole-page-recognizer.js";
import { createFixedClock } from "./fixed-clock.js";
import { createMemoryDocumentRegistry } from "./memory-document-registry.js";
import { createMemoryIngestEvents } from "./memory-ingest-events.js";
import { createMemoryPageAdopter } from "./memory-page-adopter.js";
import { createMemoryPageFactsStore } from "./memory-page-facts-store.js";
import type { PipelineDeps } from "../application/pipeline-deps.js";
import { createResumeIngest } from "../application/use-cases/resume-ingest.js";
import { createStartPipeline } from "../application/use-cases/start-pipeline.js";

export function createPipelineHarness(options?: {
  readonly pageCount?: number;
  readonly textLayer?: "trusted" | "untrusted" | "none";
}) {
  const extractor = createFakePageExtractor(
    options?.textLayer === undefined
      ? undefined
      : { textLayer: options.textLayer },
  );
  const recognizer = createFakeWholePageRecognizer();
  const translator = createFakeTranslationScheduler();
  const egress = createFakeEgressCheck();
  const registry = createMemoryDocumentRegistry();
  const adopter = createMemoryPageAdopter();
  const facts = createMemoryPageFactsStore();
  const events = createMemoryIngestEvents();
  const deps: PipelineDeps = {
    registry,
    routes: createFakeRouteReader(),
    extractor,
    recognizer,
    adopter,
    translator,
    facts,
    egress,
    egressTargets: {
      recognition: {
        vendorId: "vendor-mm",
        capability: "multimodal",
        host: "mm.example.test",
      },
      translation: {
        vendorId: "vendor-tr",
        capability: "translate",
        host: "tr.example.test",
      },
    },
    events,
    clock: createFixedClock(
      Array.from({ length: 400 }, (_, index) => index + 1),
    ),
  };
  return {
    deps,
    extractor,
    recognizer,
    translator,
    egress,
    registry,
    adopter,
    events,
    start: createStartPipeline(deps),
    resume: createResumeIngest(deps),
    pageCount: options?.pageCount ?? 2,
  };
}
