import type {
  DocTerm,
  GlossaryEntry,
  TermDomain,
} from "../application/ports/term-store.js";

import type { TermFailureKind } from "../domain/failure-kind.js";
import type { StoredTermsStatus } from "../domain/terms-state.js";
import type { StoredDocumentTerms } from "../application/ports/term-store.js";

const STATUSES: readonly StoredTermsStatus[] = [
  "idle",
  "declined",
  "extracting",
  "ready",
  "failed",
  "no_text_layer",
];

export function documentFromRows(
  documentId: string,
  row: Record<string, unknown>,
  terms: readonly DocTerm[],
  completedPages: readonly number[],
): StoredDocumentTerms | undefined {
  const status = asStatus(row["status"]);
  const consent = asConsent(row["consent"]);
  const spent = parseSpent(row["spent_json"]);
  if (status === undefined || consent === undefined || spent === undefined) {
    return undefined;
  }
  return {
    documentId,
    status,
    jobId: asNullableString(row["job_id"]),
    pagesDone: asInt(row["pages_done"]) ?? 0,
    pagesTotal: asInt(row["pages_total"]) ?? 0,
    spent,
    failureKind: asFailure(row["failure_kind"]),
    extractorVersion: asNullableString(row["extractor_version"]),
    consent,
    terms,
    completedPages,
  };
}

export function termFromRow(row: Record<string, unknown>): DocTerm | undefined {
  const termId = asString(row["term_id"]);
  const surface = asString(row["surface"]);
  const variants = parseStringArray(row["variants_json"]);
  const firstPage = asInt(row["first_page"]);
  const blockId = asString(row["first_block_id"]);
  const sourceBlockId = asString(row["first_source_block_id"]);
  const occurrences = asInt(row["occurrences"]);
  if (
    termId === undefined ||
    surface === undefined ||
    variants === undefined ||
    firstPage === undefined ||
    blockId === undefined ||
    sourceBlockId === undefined ||
    occurrences === undefined
  ) {
    return undefined;
  }
  const term: DocTerm = {
    termId,
    surface,
    variants,
    translation: asNullableString(row["translation"]),
    keepOriginal: row["keep_original"] === 1,
    firstOccurrence: { page: firstPage, blockId, sourceBlockId },
    occurrences,
    inGlossary: false,
    domain: parseDomain(row["domain_json"]),
  };
  const definition = parseDefinition(row["definition_json"]);
  if (definition !== undefined) {
    return { ...term, definition };
  }
  return term;
}

export function glossaryFromRow(
  row: Record<string, unknown>,
): GlossaryEntry | undefined {
  const source = asString(row["source"]);
  const target = asString(row["target"]);
  if (source === undefined || target === undefined) {
    return undefined;
  }
  const note = asNullableString(row["note"]);
  if (note === null) {
    return { source, target };
  }
  return { source, target, note };
}

function asStatus(value: unknown): StoredTermsStatus | undefined {
  return STATUSES.find((status) => status === value);
}

function asConsent(value: unknown): StoredDocumentTerms["consent"] | undefined {
  if (value === "none" || value === "once" || value === "always_vendor") {
    return value;
  }
  return undefined;
}

function asFailure(value: unknown): TermFailureKind | null {
  if (
    value === "network" ||
    value === "model_error" ||
    value === "budget_exhausted"
  ) {
    return value;
  }
  return null;
}

function parseSpent(value: unknown): number | "unknown" | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed === "unknown" || typeof parsed === "number") {
      return parsed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function parseStringArray(value: unknown): string[] | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return undefined;
    }
    return parsed.flatMap((item) => (typeof item === "string" ? [item] : []));
  } catch {
    return undefined;
  }
}

function parseDomain(value: unknown): TermDomain | null {
  if (typeof value !== "string" || value.length === 0) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "id" in parsed &&
      "name" in parsed &&
      "source" in parsed &&
      typeof parsed.id === "string" &&
      typeof parsed.name === "string" &&
      (parsed.source === "llm" || parsed.source === "user")
    ) {
      return { id: parsed.id, name: parsed.name, source: parsed.source };
    }
    return null;
  } catch {
    return null;
  }
}

function parseDefinition(value: unknown): DocTerm["definition"] | undefined {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "page" in parsed &&
      "blockId" in parsed &&
      "text" in parsed &&
      typeof parsed.page === "number" &&
      typeof parsed.blockId === "string" &&
      typeof parsed.text === "string"
    ) {
      return {
        page: parsed.page,
        blockId: parsed.blockId,
        text: parsed.text,
      };
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asInt(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value)
    ? value
    : undefined;
}
