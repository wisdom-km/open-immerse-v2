import type {
  FormulaCropRef,
  StoredTranslationBlock,
} from "../application/ports/provider-call.js";
import type { TranslationCacheEntry } from "../application/ports/translation-store.js";

const KINDS: readonly StoredTranslationBlock["blockKind"][] = [
  "paragraph",
  "heading",
  "caption",
  "footnote",
  "list_item",
  "quote",
];

export function blockFromRow(
  row: Record<string, unknown>,
): StoredTranslationBlock | undefined {
  const ids = readBlockIds(row);
  const crops = parseCrops(row.crops_json);
  const codes = parseCodes(row.check_codes_json);
  const blockKind = readKind(row.block_kind);
  const status = readStatus(row.status);
  const failureKind = readFailure(row.failure_kind);
  const checkResult = readCheck(row.check_result);
  if (
    ids === undefined ||
    blockKind === undefined ||
    status === undefined ||
    failureKind === undefined ||
    crops === undefined ||
    codes === undefined ||
    checkResult === undefined ||
    !hasModelFields(row)
  ) {
    return undefined;
  }
  return {
    documentId: ids.documentId,
    revisionId: ids.revisionId,
    sourceBlockId: ids.sourceBlockId,
    blockKind,
    version: ids.version,
    status,
    failureKind,
    markdown: typeof row.markdown === "string" ? row.markdown : null,
    crops,
    formatVersion: "oi-md/1",
    model: { providerId: row.provider_id, modelId: row.model_id },
    targetLang: "zh-CN",
    cacheKey: row.cache_key,
    formulaDigest: row.formula_digest,
    check: { result: checkResult, codes },
    updatedAt: row.updated_at,
  };
}

export function cacheFromRow(
  row: Record<string, unknown>,
): TranslationCacheEntry | undefined {
  const crops = parseCrops(row.crops_json);
  const codes = parseCodes(row.check_codes_json);
  if (
    typeof row.cache_key !== "string" ||
    typeof row.markdown !== "string" ||
    crops === undefined ||
    codes === undefined ||
    typeof row.provider_id !== "string" ||
    typeof row.model_id !== "string" ||
    typeof row.created_at !== "string"
  ) {
    return undefined;
  }
  return {
    cacheKey: row.cache_key,
    markdown: row.markdown,
    crops,
    check: { result: "passed", codes },
    model: { providerId: row.provider_id, modelId: row.model_id },
    createdAt: row.created_at,
  };
}

function readBlockIds(row: Record<string, unknown>):
  | Readonly<{
      documentId: StoredTranslationBlock["documentId"];
      revisionId: StoredTranslationBlock["revisionId"];
      sourceBlockId: StoredTranslationBlock["sourceBlockId"];
      version: number;
    }>
  | undefined {
  if (
    typeof row.document_id !== "string" ||
    typeof row.revision_id !== "string" ||
    typeof row.source_block_id !== "string" ||
    typeof row.version !== "number"
  ) {
    return undefined;
  }
  return {
    documentId: row.document_id as StoredTranslationBlock["documentId"],
    revisionId: row.revision_id as StoredTranslationBlock["revisionId"],
    sourceBlockId:
      row.source_block_id as StoredTranslationBlock["sourceBlockId"],
    version: row.version,
  };
}

function hasModelFields(row: Record<string, unknown>): row is Record<
  string,
  unknown
> & {
  provider_id: string;
  model_id: string;
  cache_key: string;
  formula_digest: string;
  updated_at: string;
} {
  return (
    typeof row.provider_id === "string" &&
    typeof row.model_id === "string" &&
    typeof row.cache_key === "string" &&
    typeof row.formula_digest === "string" &&
    typeof row.updated_at === "string"
  );
}

function parseCrops(value: unknown): readonly FormulaCropRef[] | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return undefined;
    }
    const crops: FormulaCropRef[] = [];
    for (const item of parsed) {
      const crop = parseCrop(item);
      if (crop === undefined) {
        return undefined;
      }
      crops.push(crop);
    }
    return crops;
  } catch {
    return undefined;
  }
}

function parseCrop(value: unknown): FormulaCropRef | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const row = value as Record<string, unknown>;
  if (
    typeof row.fragmentId !== "string" ||
    typeof row.at !== "number" ||
    (row.display !== "inline" && row.display !== "block")
  ) {
    return undefined;
  }
  if (row.kind === "crop" && typeof row.assetId === "string") {
    return {
      fragmentId: row.fragmentId,
      at: row.at,
      display: row.display,
      kind: "crop",
      assetId: row.assetId as Extract<
        FormulaCropRef,
        { kind: "crop" }
      >["assetId"],
    };
  }
  if (row.kind === "page_link" && typeof row.page === "number") {
    return {
      fragmentId: row.fragmentId,
      at: row.at,
      display: row.display,
      kind: "page_link",
      page: row.page,
    };
  }
  return undefined;
}

function parseCodes(value: unknown): readonly string[] | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return undefined;
    }
    const codes: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") {
        return undefined;
      }
      codes.push(item);
    }
    return codes;
  } catch {
    return undefined;
  }
}

function readKind(
  value: unknown,
): StoredTranslationBlock["blockKind"] | undefined {
  return KINDS.find((kind) => kind === value);
}

function readStatus(
  value: unknown,
): StoredTranslationBlock["status"] | undefined {
  if (value === "success" || value === "failed" || value === "retranslating") {
    return value;
  }
  return undefined;
}

function readFailure(
  value: unknown,
): StoredTranslationBlock["failureKind"] | undefined {
  if (value === null) {
    return null;
  }
  if (
    value === "check_failed" ||
    value === "network" ||
    value === "model_error"
  ) {
    return value;
  }
  return undefined;
}

function readCheck(
  value: unknown,
): StoredTranslationBlock["check"]["result"] | undefined {
  if (value === "passed" || value === "failed" || value === "not_run") {
    return value;
  }
  return undefined;
}
