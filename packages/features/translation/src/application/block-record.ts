import type { FormulaCropRef, StoredTranslationBlock } from "@oi/contracts";

import type { TranslationBlockKind } from "../domain/cache-key.js";
import type { TranslationFailureKind } from "../domain/failure-kind.js";
import { FORMAT_VERSION } from "../domain/versions.js";

export type BlockRecordInput = Readonly<{
  documentId: string;
  revisionId: string;
  sourceBlockId: string;
  blockKind: TranslationBlockKind;
  version: number;
  status: StoredTranslationBlock["status"];
  failureKind: TranslationFailureKind | null;
  markdown: string | null;
  crops: readonly FormulaCropRef[];
  providerId: string;
  modelId: string;
  cacheKey: string;
  formulaDigest: string;
  check: StoredTranslationBlock["check"];
  updatedAt: string;
}>;

export function buildBlockRecord(
  input: BlockRecordInput,
): StoredTranslationBlock {
  return {
    documentId: input.documentId as StoredTranslationBlock["documentId"],
    revisionId: input.revisionId as StoredTranslationBlock["revisionId"],
    sourceBlockId:
      input.sourceBlockId as StoredTranslationBlock["sourceBlockId"],
    blockKind: input.blockKind,
    version: input.version,
    status: input.status,
    failureKind: input.failureKind,
    markdown: input.markdown,
    crops: input.crops,
    formatVersion: FORMAT_VERSION,
    model: { providerId: input.providerId, modelId: input.modelId },
    targetLang: "zh-CN",
    cacheKey: input.cacheKey,
    formulaDigest: input.formulaDigest,
    check: input.check,
    updatedAt: input.updatedAt,
  };
}
