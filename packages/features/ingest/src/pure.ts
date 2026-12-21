export { ingestFailure } from "./domain/ingest-failure.js";
export type { IngestCode, IngestFailure } from "./domain/ingest-failure.js";
export {
  decideNextIngestStep,
  egressBlocks,
  pageDone,
} from "./domain/ingest-policy.js";
export type {
  IngestStepKind,
  IngestStopReason,
  IngestView,
  NextIngestStep,
  PageExtractMode,
  PageWorkFacts,
  PipelineFacts,
  TextLayerKind,
} from "./domain/ingest-steps.js";
export {
  decidePageExtractMode,
  layoutEnabled,
  needsWholePageRecognition,
  recognitionHas,
  viewStartsPipeline,
} from "./domain/page-extract-mode.js";
