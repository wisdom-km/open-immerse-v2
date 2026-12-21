export { openFailure } from "./domain/open-failure.js";
export type { OpenCode, OpenFailure } from "./domain/open-failure.js";
export { ingestFailure } from "./domain/ingest-failure.js";
export type { IngestCode, IngestFailure } from "./domain/ingest-failure.js";
export type { JobIdSource } from "./application/ports/job-ids.js";
export type {
  LibraryLookup,
  LibraryLookupHit,
} from "./application/ports/library-lookup.js";
export type { Openings } from "./application/ports/openings.js";
export type {
  IngestIpcDeps,
  IngestIpcHandlers,
} from "./application/ingest-ipc.js";
export { createOpenDocument } from "./application/use-cases/open-document.js";
export type {
  OpenDocument,
  OpenDocumentDeps,
  OpenDocumentInput,
  OpenDocumentValue,
} from "./application/use-cases/open-document.js";
export { createStartPipeline } from "./application/use-cases/start-pipeline.js";
export type {
  StartPipeline,
  StartPipelineInput,
} from "./application/use-cases/start-pipeline.js";
export { createResumeIngest } from "./application/use-cases/resume-ingest.js";
export type {
  ResumeIngest,
  ResumeIngestInput,
} from "./application/use-cases/resume-ingest.js";
export type { PipelineDeps } from "./application/pipeline-deps.js";
export type {
  PagePipelineResult,
  PipelineSuccess,
} from "./application/run-pipeline.js";
export type { IngestCancel } from "./application/ports/ingest-cancel.js";
export type {
  DocumentRegistry,
  RegisteredDocument,
} from "./application/ports/document-registry.js";
export type {
  ExtractedPage,
  IngestPageImage,
  PageExtractor,
} from "./application/ports/page-extractor.js";
export type { WholePageRecognizer } from "./application/ports/whole-page-recognizer.js";
export type {
  AdoptedBlockView,
  AdoptedPageView,
  PageAdopter,
} from "./application/ports/page-adopter.js";
export type {
  PageTranslationStatus,
  TranslationScheduler,
} from "./application/ports/translation-scheduler.js";
export type { PageFactsStore } from "./application/ports/page-facts-store.js";
export type { RouteReader } from "./application/ports/route-reader.js";
export type {
  IngestEvents,
  IngestProgressEvent,
} from "./application/ports/ingest-events.js";
export type { IngestEgressTargets } from "./application/ports/egress-targets.js";
export type {
  IngestPortCode,
  IngestPortFailure,
} from "./application/ports/ingest-port-failure.js";
export { createIngestIpcHandlers } from "./adapters/ipc-handlers.js";
