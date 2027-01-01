import type { AppStorage } from "@oi/platform-node";

import type { AiServiceStore } from "../application/ports/ai-service-store.js";
import type {
  AiServiceCapability,
  AiServiceMetadata,
  ChatApiFormat,
} from "../domain/ai-service-record.js";
import { parseRecordFailure } from "../domain/parse-record-failure.js";
import { saveParseFailure } from "../domain/save-parse-failure.js";

const SELECT_ONE =
  "SELECT vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot FROM set_providers WHERE purpose = ?";

const SELECT_AI =
  "SELECT vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot FROM set_providers WHERE purpose IN ('multimodal', 'translation', 'term-extraction')";

const DELETE_ONE = "DELETE FROM set_providers WHERE purpose = ?";

const INSERT_ONE =
  "INSERT INTO set_providers (vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot) VALUES (?, ?, ?, ?, ?, ?, ?)";

export function createSqliteAiServiceStore(
  storage: AppStorage,
): AiServiceStore {
  return {
    readMetadata: (capability) => readOne(storage, capability),
    writeMetadata: (metadata) => writeOne(storage, metadata),
    listMetadata: () => listAll(storage),
  };
}

function writeOne(
  storage: AppStorage,
  metadata: AiServiceMetadata,
): ReturnType<AiServiceStore["writeMetadata"]> {
  try {
    storage.transaction(() => {
      storage.execute(DELETE_ONE, [metadata.capability]);
      storage.execute(INSERT_ONE, [
        metadata.vendorId,
        metadata.format,
        metadata.baseUrl,
        metadata.modelId,
        JSON.stringify([...metadata.allowedHosts]),
        metadata.capability,
        metadata.credentialSlot,
      ]);
    });
  } catch {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  return { ok: true, value: undefined };
}

function readOne(
  storage: AppStorage,
  capability: AiServiceCapability,
): ReturnType<AiServiceStore["readMetadata"]> {
  const rows = storage.queryAll(SELECT_ONE, [capability]);
  if (rows.length === 0) {
    return { ok: true, value: null };
  }
  const parsed = rows.length === 1 ? parseRow(rows[0], capability) : undefined;
  if (parsed === undefined) {
    return { ok: false, error: parseRecordFailure("storage_corrupt") };
  }
  return { ok: true, value: parsed };
}

function listAll(
  storage: AppStorage,
): ReturnType<AiServiceStore["listMetadata"]> {
  const rows = storage.queryAll(SELECT_AI);
  const parsed: AiServiceMetadata[] = [];
  for (const row of rows) {
    const capability = asCapability(row.purpose);
    const item =
      capability === undefined ? undefined : parseRow(row, capability);
    if (item === undefined) {
      return { ok: false, error: parseRecordFailure("storage_corrupt") };
    }
    parsed.push(item);
  }
  return { ok: true, value: parsed };
}

function parseRow(
  row: Record<string, unknown> | undefined,
  capability: AiServiceCapability,
): AiServiceMetadata | undefined {
  if (row === undefined) {
    return undefined;
  }
  const vendorId = text(row.vendor_id);
  const format = asFormat(row.format);
  const baseUrl = text(row.base_url);
  const modelId = text(row.model_id);
  const credentialSlot = text(row.credential_slot);
  const allowedHosts = hosts(row.allowed_hosts);
  if (
    vendorId === undefined ||
    format === undefined ||
    baseUrl === undefined ||
    modelId === undefined ||
    credentialSlot === undefined ||
    allowedHosts === undefined
  ) {
    return undefined;
  }
  return {
    capability,
    vendorId,
    format,
    baseUrl,
    modelId,
    allowedHosts,
    credentialSlot,
  };
}

function asCapability(value: unknown): AiServiceCapability | undefined {
  if (
    value === "multimodal" ||
    value === "translation" ||
    value === "term-extraction"
  ) {
    return value;
  }
  return undefined;
}

function asFormat(value: unknown): ChatApiFormat | undefined {
  if (
    value === "openai-chat" ||
    value === "anthropic-messages" ||
    value === "gemini-generate-content"
  ) {
    return value;
  }
  return undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function hosts(value: unknown): readonly string[] | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    return stringList(JSON.parse(value));
  } catch {
    return undefined;
  }
}

function stringList(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const list: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      return undefined;
    }
    list.push(item);
  }
  return list;
}
