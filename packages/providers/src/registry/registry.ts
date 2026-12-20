import type {
  ChatApiFormat,
  ModelCapabilities,
  ProviderRegistryRecord,
} from "@oi/contracts";

import { hostAllowed } from "../http/host.js";
import { REGISTERED_DEV_ENV_VARS } from "./dev-env-vars.js";
import {
  capabilitiesWithinFormat,
  CHAT_FORMAT_SUPPORT,
  type VendorRecord,
} from "./types.js";
import { anthropicVendor } from "./vendors/anthropic.js";
import { geminiVendor } from "./vendors/gemini.js";
import { ollamaVendor } from "./vendors/ollama.js";
import { openaiVendor } from "./vendors/openai.js";
import { qianfanVendor } from "./vendors/qianfan.js";
import { zhipuVendor } from "./vendors/zhipu.js";

const VENDORS: readonly VendorRecord[] = [
  openaiVendor,
  anthropicVendor,
  geminiVendor,
  zhipuVendor,
  qianfanVendor,
  ollamaVendor,
];

const CHAT_FORMATS: ReadonlySet<string> = new Set([
  "openai-chat",
  "anthropic-messages",
  "gemini-generate-content",
]);

export function listVendors(): readonly VendorRecord[] {
  return VENDORS;
}

export function findVendor(vendorId: string): VendorRecord | undefined {
  return VENDORS.find((vendor) => vendor.vendorId === vendorId);
}

export function isChatApiFormat(value: string): value is ChatApiFormat {
  return CHAT_FORMATS.has(value);
}

export function listPresets(): readonly ProviderRegistryRecord[] {
  const records: ProviderRegistryRecord[] = [];
  for (const vendor of VENDORS) {
    for (const model of vendor.models) {
      records.push({
        vendorId: vendor.vendorId,
        format: vendor.endpoints.chat.format,
        baseUrl: vendor.endpoints.chat.baseUrl,
        allowedHosts: [...vendor.allowedHosts],
        modelId: model.modelId,
        capabilities: model.capabilities,
        credentialSlot: vendor.auth.secretSlot,
      });
    }
  }
  return records;
}

export function validateRegistry(
  vendors: readonly VendorRecord[] = VENDORS,
): readonly string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const vendor of vendors) {
    if (seen.has(vendor.vendorId)) {
      problems.push(`duplicate vendorId ${vendor.vendorId}`);
    }
    seen.add(vendor.vendorId);
    problems.push(...validateVendor(vendor));
  }
  return problems;
}

function validateVendor(vendor: VendorRecord): string[] {
  const problems: string[] = [];
  if (!hostAllowed(vendor.endpoints.chat.baseUrl, vendor.allowedHosts)) {
    problems.push(`${vendor.vendorId} chat baseUrl host is not allowed`);
  }
  if (
    vendor.endpoints.chatAlt !== undefined &&
    !hostAllowed(vendor.endpoints.chatAlt.baseUrl, vendor.allowedHosts)
  ) {
    problems.push(`${vendor.vendorId} alt baseUrl host is not allowed`);
  }
  for (const name of Object.values(vendor.devEnvVars)) {
    if (!REGISTERED_DEV_ENV_VARS.has(name)) {
      problems.push(`${vendor.vendorId} devEnvVars ${name} is not registered`);
    }
  }
  for (const model of vendor.models) {
    if (!capabilitiesWithinFormat(model.capabilities, CHAT_FORMAT_SUPPORT)) {
      problems.push(
        `${vendor.vendorId}/${model.modelId} capabilities exceed format`,
      );
    }
  }
  return problems;
}

export function unknownCapabilities(): ModelCapabilities {
  return {
    chat: false,
    vision: false,
    ocr: false,
    scoring: false,
    streaming: false,
  };
}
