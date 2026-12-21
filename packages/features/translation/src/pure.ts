export {
  FORMAT_VERSION,
  FORMULA_SPAN_VERSION,
  PLACEHOLDER_PROTOCOL_VERSION,
  PROMPT_VERSION,
} from "./domain/versions.js";
export { sha256Hex } from "./domain/sha256.js";
export {
  cacheKeyParts,
  computeCacheKey,
  defaultPromptVersion,
} from "./domain/cache-key.js";
export type {
  CacheKeyInput,
  CacheKeyParts,
  TranslationBlockKind,
} from "./domain/cache-key.js";
export {
  computeFormulaDigest,
  writingFromDisplayDecision,
} from "./domain/formula-digest.js";
export type {
  FormulaDigestFragment,
  FormulaDisplayDecision,
  FormulaWriting,
} from "./domain/formula-digest.js";
export { glossaryDigest, glossaryHitsForBlock } from "./domain/glossary.js";
export type { GlossaryEntry } from "./domain/glossary.js";
export { buildTranslatePrompt } from "./domain/prompts/translate-block.js";
export type {
  TranslatePrompt,
  TranslatePromptInput,
} from "./domain/prompts/translate-block.js";
export { segmentBlocks } from "./domain/segmenter.js";
export type {
  SegmentBatch,
  SegmentBlock,
  SegmentLimits,
  SegmentResult,
  SegmentTooLong,
} from "./domain/segmenter.js";
export { classifyTranslationFailure } from "./domain/failure-kind.js";
export type {
  ClassifiedFailure,
  FailureSource,
  ProviderFailureKind,
  TranslationFailureKind,
} from "./domain/failure-kind.js";
export {
  decideRetry,
  MAX_TRANSLATION_ATTEMPTS,
} from "./domain/retry-policy.js";
export type { RetryDecision, RetryInput } from "./domain/retry-policy.js";
export {
  aggregateBlockProgress,
  aggregatePageProgress,
  countFinishedBlocks,
} from "./domain/progress.js";
export type {
  BlockProgressStatus,
  ProgressCount,
  TranslationProgress,
  TranslationProgressStep,
  TranslationProgressUnit,
} from "./domain/progress.js";
export { isTranslatableBlockKind } from "./domain/block-scope.js";
export type { SourceBlockKind } from "./domain/block-scope.js";
export {
  decideRetranslate,
  shouldReadCache,
  shouldWriteCache,
} from "./domain/retranslate.js";
export type {
  BlockStatus,
  RetranslateDecision,
  RetranslateInput,
  RetranslateLatest,
} from "./domain/retranslate.js";
export {
  extractPlaceholders,
  isIdentityPlaceholderText,
} from "./domain/placeholder.js";
export type {
  ExtractPlaceholdersInput,
  ExtractPlaceholdersResult,
  FormulaProtectInput,
  ProtectedFragment,
} from "./domain/placeholder.js";
export { checkTranslationIntegrity } from "./domain/integrity-check.js";
export type {
  IntegrityCode,
  IntegrityResult,
} from "./domain/integrity-check.js";
export { escapeModelText, restoreMarkdown } from "./domain/markdown-restore.js";
export type {
  RestoreMarkdownResult,
  RestoredCrop,
} from "./domain/markdown-restore.js";
export {
  IDENTITY_MODEL_ID,
  IDENTITY_PROVIDER_ID,
  isIdentityBlock,
} from "./domain/identity-block.js";
export { transitionBlockStatus } from "./domain/block-status.js";
export type {
  StatusTransition,
  TranslationBlockStatus,
} from "./domain/block-status.js";
export {
  displayForVersions,
  pickAdoptedVersion,
} from "./domain/adopted-version.js";
export type {
  AdoptedDisplay,
  VersionedBlock,
} from "./domain/adopted-version.js";
export {
  projectBlockView,
  shouldRenderShownMarkdown,
} from "./domain/block-view.js";
export type { BlockViewProjection, ViewVersion } from "./domain/block-view.js";
export {
  formulaMarkFromDecision,
  formulaMarksFromDecisions,
} from "./domain/formula-mark.js";
export type {
  FormulaMarkInput,
  FormulaMarkView,
  TranslationFormulaMark,
} from "./domain/formula-mark.js";
export { insertFormulaCrops } from "./domain/insert-formula-crops.js";
export type {
  CropSpan,
  TranslationCropRef,
} from "./domain/insert-formula-crops.js";
export { digestFragmentsFromProtected } from "./domain/digest-fragments.js";
