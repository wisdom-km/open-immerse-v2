import type {
  AiServiceBinding,
  AiServiceCapability,
  AiServiceStatus,
  ChatApiFormat,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { acceptServiceBaseUrl, hostAllowed } from "./egress-destination.js";
import { credentialSlotFor } from "./provider-config-validate.js";
import {
  parseRecordFailure,
  type ParseRecordFailure,
} from "./parse-record-failure.js";
import type { ParseSecretAnswer } from "./parse-record.js";

export type { AiServiceCapability, ChatApiFormat };

export type AiServiceMetadata = Readonly<{
  capability: AiServiceCapability;
  vendorId: string;
  format: ChatApiFormat;
  baseUrl: string;
  modelId: string;
  allowedHosts: readonly string[];
  credentialSlot: string;
}>;

export function bindingFromMetadata(row: AiServiceMetadata): AiServiceBinding {
  return {
    capability: row.capability,
    vendorId: row.vendorId,
    format: row.format,
    baseUrl: row.baseUrl,
    modelId: row.modelId,
    allowedHosts: [...row.allowedHosts],
  };
}

export function classifyAiRecord(
  row: AiServiceMetadata | null,
  lookup: (slot: string) => ParseSecretAnswer,
): Result<"configured" | "unconfigured", ParseRecordFailure> {
  if (row === null) {
    return { ok: true, value: "unconfigured" };
  }
  if (!validAiRow(row)) {
    return { ok: false, error: parseRecordFailure("storage_corrupt") };
  }
  if (lookup(row.credentialSlot) === "usable") {
    return { ok: true, value: "configured" };
  }
  return { ok: false, error: parseRecordFailure("secret_unavailable") };
}

export function aiServiceStatus(input: {
  readonly multimodal: "configured" | "unconfigured";
  readonly translation: "configured" | "unconfigured";
  readonly termExtraction: "configured" | "unconfigured";
  readonly qa: "configured" | "unconfigured";
}): AiServiceStatus {
  return {
    multimodal: input.multimodal,
    translation: input.translation,
    termExtraction: input.termExtraction,
    qa: input.qa,
  };
}

export function validAiRow(row: AiServiceMetadata): boolean {
  const accepted = acceptServiceBaseUrl(row.baseUrl);
  return (
    filled(row.vendorId) &&
    filled(row.baseUrl) &&
    filled(row.modelId) &&
    accepted !== undefined &&
    hostAllowed(accepted.hostname, row.allowedHosts) &&
    row.credentialSlot === credentialSlotFor(row.capability) &&
    row.allowedHosts.length > 0 &&
    row.allowedHosts.every(filled) &&
    knownFormat(row.format)
  );
}

function knownFormat(format: string): format is ChatApiFormat {
  return (
    format === "openai-chat" ||
    format === "anthropic-messages" ||
    format === "gemini-generate-content"
  );
}

function filled(value: string): boolean {
  return value.length > 0;
}
