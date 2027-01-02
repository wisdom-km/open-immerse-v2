export {
  acceptsImagesFromVision,
  selectQaContext,
} from "./domain/context-selection.js";
export type {
  ChatCapabilities,
  QaContextFacts,
  QaRegionFact,
} from "./domain/context-selection.js";
export {
  citationsFromAnswer,
  parseAnswerCitations,
  stripCitationMarkers,
  verifyCitations,
} from "./domain/citation.js";
export type {
  CitationBlock,
  CitationCatalog,
  RawCitation,
} from "./domain/citation.js";
export { closedAnswerBlocks, splitStreaming } from "./domain/stream-split.js";
export type { StreamingSplit } from "./domain/stream-split.js";
export { QA_CAPABILITY, QA_SEND_KIND } from "./domain/versions.js";
