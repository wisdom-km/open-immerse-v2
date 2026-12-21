export {
  EXTRACTOR_VERSION,
  TERM_CAPABILITY,
  TERM_PROMPT_VERSION,
} from "./domain/versions.js";
export {
  normalizeSurface,
  normalizeTermKey,
  normalizeVariants,
  termIdFromSurface,
} from "./domain/term-normalize.js";
export type { NormalizedTermKey } from "./domain/term-normalize.js";
export type { TermCandidate } from "./domain/term-candidate.js";
export { dedupeTermCandidates, mergeDocTerms } from "./domain/term-dedupe.js";
export {
  applyGlossaryTranslations,
  markGlossaryHits,
  preserveUserDomain,
  resolveGlossaryConflict,
  sortLayeredGlossary,
} from "./domain/term-merge.js";
export type { LayeredGlossaryEntry } from "./domain/term-merge.js";
export { sortDocTerms } from "./domain/term-sort.js";
export type { TermSortKey } from "./domain/term-sort.js";
export {
  estimateExtractionQuote,
  quoteBlocksExtraction,
  wouldExceedCaps,
} from "./domain/extraction-quote.js";
export type { QuoteFacts } from "./domain/extraction-quote.js";
export {
  classifyTermFailure,
  isRetryableTermFailure,
} from "./domain/failure-kind.js";
export type {
  TermFailureKind,
  TermProviderFailureKind,
} from "./domain/failure-kind.js";
export {
  canStartExtraction,
  decideTermsState,
  termsStatusNames,
} from "./domain/terms-state.js";
export type {
  StoredTermsStatus,
  TermsStateFacts,
  TermsStatusName,
} from "./domain/terms-state.js";
export { parseExtractionOutput } from "./domain/parse-extraction.js";
export { buildExtractionPrompt } from "./domain/extraction-prompt.js";
export type {
  ExtractionPrompt,
  ExtractionPromptInput,
} from "./domain/extraction-prompt.js";
