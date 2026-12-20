import { canonicalJson } from "./canonical.js";
import { sha256Hex } from "./sha256.js";
import {
  FORMAT_VERSION,
  FORMULA_SPAN_VERSION,
  PLACEHOLDER_PROTOCOL_VERSION,
  PROMPT_VERSION,
} from "./versions.js";

export type TranslationBlockKind =
  | "paragraph"
  | "heading"
  | "caption"
  | "footnote"
  | "list_item"
  | "quote";

export type CacheKeyInput = Readonly<{
  placeholderText: string;
  blockKind: TranslationBlockKind;
  formulaDigest: string;
  providerId: string;
  modelId: string;
  targetLang: string;
  promptVersion: string;
  polish: boolean;
  glossaryDigest: string;
  contextBefore: string;
  contextAfter: string;
}>;

export type CacheKeyParts = Readonly<{
  formatVersion: typeof FORMAT_VERSION;
  placeholderProtocolVersion: typeof PLACEHOLDER_PROTOCOL_VERSION;
  formulaSpanVersion: typeof FORMULA_SPAN_VERSION;
  placeholderTextHash: string;
  blockKind: TranslationBlockKind;
  formulaDigest: string;
  providerId: string;
  modelId: string;
  targetLang: string;
  promptVersion: string;
  polish: boolean;
  glossaryDigest: string;
  contextBeforeHash: string;
  contextAfterHash: string;
}>;

/** 提示词读到的每一项都进入这份规范化字段。 */
export function cacheKeyParts(input: CacheKeyInput): CacheKeyParts {
  return {
    formatVersion: FORMAT_VERSION,
    placeholderProtocolVersion: PLACEHOLDER_PROTOCOL_VERSION,
    formulaSpanVersion: FORMULA_SPAN_VERSION,
    placeholderTextHash: sha256Hex(input.placeholderText),
    blockKind: input.blockKind,
    formulaDigest: input.formulaDigest,
    providerId: input.providerId,
    modelId: input.modelId,
    targetLang: input.targetLang,
    promptVersion: input.promptVersion,
    polish: input.polish,
    glossaryDigest: input.glossaryDigest,
    contextBeforeHash: sha256Hex(input.contextBefore),
    contextAfterHash: sha256Hex(input.contextAfter),
  };
}

/** 规范化字段的 SHA-256。不含文献、采用版本与区块号。 */
export function computeCacheKey(input: CacheKeyInput): string {
  return sha256Hex(canonicalJson(cacheKeyParts(input)));
}

export function defaultPromptVersion(): string {
  return PROMPT_VERSION;
}
