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
export { createGetTerms } from "./application/use-cases/get-terms.js";
export type { GetTerms } from "./application/use-cases/get-terms.js";
export { createAnswerExtractionConsent } from "./application/use-cases/answer-extraction-consent.js";
export type { AnswerExtractionConsent } from "./application/use-cases/answer-extraction-consent.js";
export { createRetryExtraction } from "./application/use-cases/retry-extraction.js";
export type { RetryExtraction } from "./application/use-cases/retry-extraction.js";
export { createRunDocumentExtraction } from "./application/use-cases/run-document-extraction.js";
export type { RunDocumentExtraction } from "./application/use-cases/run-document-extraction.js";
export { createListGlossary } from "./application/use-cases/list-glossary.js";
export type { ListGlossary } from "./application/use-cases/list-glossary.js";
export { createAddGlossaryEntry } from "./application/use-cases/add-glossary-entry.js";
export type {
  AddGlossaryEntry,
  GlossaryScope,
} from "./application/use-cases/add-glossary-entry.js";
export { createUpdateGlossaryEntry } from "./application/use-cases/update-glossary-entry.js";
export type { UpdateGlossaryEntry } from "./application/use-cases/update-glossary-entry.js";
export { createDeleteGlossaryEntry } from "./application/use-cases/delete-glossary-entry.js";
export type { DeleteGlossaryEntry } from "./application/use-cases/delete-glossary-entry.js";
export type { TermUseCaseError } from "./application/errors.js";
export type { TermUseCaseDeps } from "./application/use-case-deps.js";
export type {
  TermStore,
  StoredDocumentTerms,
} from "./application/ports/term-store.js";
export type {
  TermExtractionCancel,
  TermExtractionProvider,
  TermExtractionProviderFailure,
  TermExtractionProviderRequest,
  TermExtractionProviderSuccess,
} from "./application/ports/term-extraction-provider.js";
export type {
  TermConfigSource,
  TermExtractionConfig,
} from "./application/ports/term-config.js";
export type {
  TextLayerDocument,
  TextLayerPage,
  TextLayerSource,
} from "./application/ports/text-layer-source.js";
export type { TermsEventPublisher } from "./application/ports/terms-events.js";
export type { TermJobIds } from "./application/ports/job-ids.js";
export type { TermClock } from "./application/ports/term-clock.js";
export type {
  QuoteLimits,
  QuoteLimitsSource,
} from "./application/ports/quote-limits.js";
export type {
  TermConsentDecision,
  TermEgressConsent,
} from "./application/ports/term-egress-consent.js";
