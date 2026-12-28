import type { MdDocument } from "@oi/contracts";

export function asMdDocument(value: unknown): MdDocument | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record["blocks"])) {
    return null;
  }
  if (typeof record["title"] !== "string") {
    return null;
  }
  if (typeof record["revision"] !== "string") {
    return null;
  }
  if (typeof record["truncated"] !== "boolean") {
    return null;
  }
  if (!Array.isArray(record["headings"]) || !Array.isArray(record["links"])) {
    return null;
  }
  if (record["fileId"] !== null && typeof record["fileId"] !== "string") {
    return null;
  }
  return value as MdDocument;
}
