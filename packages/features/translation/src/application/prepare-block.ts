import type { TranslationBlockKind } from "../domain/cache-key.js";
import { computeCacheKey } from "../domain/cache-key.js";
import { digestFragmentsFromProtected } from "../domain/digest-fragments.js";
import { computeFormulaDigest } from "../domain/formula-digest.js";
import {
  glossaryDigest,
  glossaryHitsForBlock,
  type GlossaryEntry,
} from "../domain/glossary.js";
import {
  extractPlaceholders,
  type FormulaProtectInput,
  type ProtectedFragment,
} from "../domain/placeholder.js";
import { PROMPT_VERSION } from "../domain/versions.js";

export type PreparedBlock = Readonly<{
  placeholderText: string;
  fragments: readonly ProtectedFragment[];
  formulaDigest: string;
  glossaryHits: readonly GlossaryEntry[];
  glossaryDigest: string;
  cacheKey: string;
}>;

export type PrepareBlockInput = Readonly<{
  sourceText: string;
  blockKind: TranslationBlockKind;
  formulas?: readonly FormulaProtectInput[];
  glossary: readonly GlossaryEntry[];
  providerId: string;
  modelId: string;
  targetLang: string;
  promptVersion?: string;
  polish: boolean;
  contextBefore: string;
  contextAfter: string;
}>;

export function prepareBlock(input: PrepareBlockInput): PreparedBlock {
  const extracted = extractPlaceholders({
    sourceText: input.sourceText,
    ...(input.formulas === undefined ? {} : { formulas: input.formulas }),
  });
  const hits = glossaryHitsForBlock(input.sourceText, input.glossary);
  const digest = computeFormulaDigest(
    digestFragmentsFromProtected(extracted.fragments),
  );
  const glossary = glossaryDigest(hits);
  return {
    placeholderText: extracted.placeholderText,
    fragments: extracted.fragments,
    formulaDigest: digest,
    glossaryHits: hits,
    glossaryDigest: glossary,
    cacheKey: computeCacheKey({
      placeholderText: extracted.placeholderText,
      blockKind: input.blockKind,
      formulaDigest: digest,
      providerId: input.providerId,
      modelId: input.modelId,
      targetLang: input.targetLang,
      promptVersion: input.promptVersion ?? PROMPT_VERSION,
      polish: input.polish,
      glossaryDigest: glossary,
      contextBefore: input.contextBefore,
      contextAfter: input.contextAfter,
    }),
  };
}
