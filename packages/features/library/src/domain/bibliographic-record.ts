import {
  parseDocumentId,
  type BibliographicRecord,
  type DocumentId,
  type LibraryEntryId,
} from "@oi/contracts";

/** 仓储读出的原始字段。缺列、坏 JSON 与非字符串作者在这里收成契约兜底。 */
export type BibliographicFields = {
  readonly documentId: LibraryEntryId;
  readonly title: string;
  readonly authors: unknown;
  readonly year: unknown;
  readonly doi: unknown;
  readonly arxivId: unknown;
  readonly arxivVersion: unknown;
};

export function toBibliographicRecord(
  fields: BibliographicFields,
): BibliographicRecord | undefined {
  const documentId = asDocumentId(fields.documentId);
  if (documentId === undefined) {
    return undefined;
  }
  return {
    documentId,
    title: typeof fields.title === "string" ? fields.title : "",
    authors: readAuthors(fields.authors),
    year: readYear(fields.year),
    doi: readOptionalText(fields.doi),
    arxivId: readOptionalText(fields.arxivId),
    arxivVersion: readOptionalText(fields.arxivVersion),
  };
}

function asDocumentId(value: string): DocumentId | undefined {
  const parsed = parseDocumentId(value);
  if (!parsed.ok) {
    return undefined;
  }
  return parsed.value;
}

function readAuthors(value: unknown): string[] {
  const items = decodeAuthors(value);
  if (items === undefined) {
    return [];
  }
  return items.filter((item): item is string => typeof item === "string");
}

function decodeAuthors(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) {
    return copyUnknownList(value);
  }
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? copyUnknownList(parsed) : undefined;
  } catch {
    return undefined;
  }
}

function copyUnknownList(value: readonly unknown[]): unknown[] {
  const items: unknown[] = [];
  for (const item of value) {
    items.push(item);
  }
  return items;
}

function readYear(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }
  return value;
}

function readOptionalText(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) {
    return null;
  }
  return value;
}
