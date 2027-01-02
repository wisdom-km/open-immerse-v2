import { readFileSync } from "node:fs";

import type { SecretCipher } from "@oi/feature-settings/main";
import type { AppStorage } from "@oi/platform-node";

import type { StoredProviderBinding } from "./provider-transport-wiring.js";

const SELECT_ONE =
  "SELECT vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot FROM set_providers WHERE purpose = ?";

const SLOT = /^[A-Za-z0-9_-]{1,80}$/;

export type AiCapability =
  | "multimodal"
  | "translation"
  | "term-extraction"
  | "qa";

export function readStoredBinding(
  storage: AppStorage,
  capability: AiCapability,
): StoredProviderBinding | null {
  try {
    const rows = storage.queryAll(SELECT_ONE, [capability]);
    if (rows.length !== 1) {
      return null;
    }
    return bindingFromRow(rows[0], capability);
  } catch {
    return null;
  }
}

export function readAiSecret(
  secretsFile: string,
  cipher: SecretCipher,
  slot: string,
): string | undefined {
  if (!SLOT.test(slot)) {
    return undefined;
  }
  const sealed = sealedSlot(secretsFile, slot);
  if (sealed === undefined) {
    return undefined;
  }
  try {
    const plain = cipher.open(sealed);
    return plain !== undefined && plain.length > 0 ? plain : undefined;
  } catch {
    return undefined;
  }
}

function bindingFromRow(
  row: Record<string, unknown> | undefined,
  capability: AiCapability,
): StoredProviderBinding | null {
  if (row === undefined) {
    return null;
  }
  const vendorId = text(row.vendor_id);
  const format = asFormat(row.format);
  const baseUrl = text(row.base_url);
  const modelId = text(row.model_id);
  const credentialSlot = text(row.credential_slot);
  const allowedHosts = hostList(row.allowed_hosts);
  if (
    vendorId === undefined ||
    format === undefined ||
    baseUrl === undefined ||
    modelId === undefined ||
    credentialSlot === undefined ||
    allowedHosts === undefined ||
    credentialSlot !== expectedSlot(capability)
  ) {
    return null;
  }
  return {
    vendorId,
    format,
    baseUrl,
    modelId,
    allowedHosts,
    credentialSlot,
    capabilities: capabilitiesFor(capability),
  };
}

function expectedSlot(capability: AiCapability): string {
  switch (capability) {
    case "multimodal":
      return "ai_multimodal";
    case "translation":
      return "ai_translation";
    case "term-extraction":
      return "ai_term_extraction";
    case "qa":
      return "ai_qa";
  }
}

function capabilitiesFor(
  capability: AiCapability,
): StoredProviderBinding["capabilities"] {
  return {
    chat: true,
    vision: capability === "multimodal",
    ocr: false,
    scoring: false,
    streaming: capability === "qa",
  };
}

function sealedSlot(file: string, slot: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (!isRecord(parsed) || parsed.v !== 1 || !isRecord(parsed.slots)) {
      return undefined;
    }
    const sealed = parsed.slots[slot];
    return typeof sealed === "string" && sealed.length > 0 ? sealed : undefined;
  } catch {
    return undefined;
  }
}

function hostList(value: unknown): readonly string[] | undefined {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return undefined;
    }
    const hosts: string[] = [];
    for (const item of parsed) {
      const host = text(item);
      if (host === undefined) {
        return undefined;
      }
      hosts.push(host);
    }
    return hosts;
  } catch {
    return undefined;
  }
}

function asFormat(value: unknown): StoredProviderBinding["format"] | undefined {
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
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
