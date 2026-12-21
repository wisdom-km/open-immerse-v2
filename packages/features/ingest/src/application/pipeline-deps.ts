import type { EgressCheck } from "@oi/contracts";
import type { Clock } from "@oi/kernel";

import type { DocumentRegistry } from "./ports/document-registry.js";
import type { IngestEgressTargets } from "./ports/egress-targets.js";
import type { IngestEvents } from "./ports/ingest-events.js";
import type { PageAdopter } from "./ports/page-adopter.js";
import type { PageExtractor } from "./ports/page-extractor.js";
import type { PageFactsStore } from "./ports/page-facts-store.js";
import type { RouteReader } from "./ports/route-reader.js";
import type { TranslationScheduler } from "./ports/translation-scheduler.js";
import type { WholePageRecognizer } from "./ports/whole-page-recognizer.js";

export type PipelineDeps = Readonly<{
  registry: DocumentRegistry;
  routes: RouteReader;
  extractor: PageExtractor;
  recognizer: WholePageRecognizer;
  adopter: PageAdopter;
  translator: TranslationScheduler;
  facts: PageFactsStore;
  egress: EgressCheck;
  egressTargets: IngestEgressTargets;
  events: IngestEvents;
  clock: Clock;
}>;
