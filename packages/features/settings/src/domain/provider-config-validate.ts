import type { AiServiceCapability, ChatApiFormat } from "@oi/contracts";

import { acceptServiceBaseUrl, hostAllowed } from "./egress-destination.js";

export type AiServiceDraft = Readonly<{
  capability: string;
  vendorId: string;
  format: string;
  baseUrl: string;
  modelId: string;
  allowedHosts: readonly string[];
  secret: string;
}>;

export type AcceptedAiService = Readonly<{
  capability: AiServiceCapability;
  vendorId: string;
  format: ChatApiFormat;
  baseUrl: string;
  modelId: string;
  allowedHosts: readonly string[];
  secret: string;
  credentialSlot: string;
}>;

const FORMATS: readonly ChatApiFormat[] = [
  "openai-chat",
  "anthropic-messages",
  "gemini-generate-content",
];

export function acceptAiServiceDraft(
  draft: AiServiceDraft,
): AcceptedAiService | undefined {
  const capability = asCapability(draft.capability);
  const format = asFormat(draft.format);
  if (capability === undefined || format === undefined) {
    return undefined;
  }
  if (!fieldsFilled(draft) || !hostsOk(draft)) {
    return undefined;
  }
  return {
    capability,
    vendorId: draft.vendorId,
    format,
    baseUrl: draft.baseUrl,
    modelId: draft.modelId,
    allowedHosts: [...draft.allowedHosts],
    secret: draft.secret,
    credentialSlot: credentialSlotFor(capability),
  };
}

export function credentialSlotFor(capability: AiServiceCapability): string {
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

export function asCapability(value: unknown): AiServiceCapability | undefined {
  if (
    value === "multimodal" ||
    value === "translation" ||
    value === "term-extraction" ||
    value === "qa"
  ) {
    return value;
  }
  return undefined;
}

function asFormat(value: string): ChatApiFormat | undefined {
  return FORMATS.find((item) => item === value);
}

function fieldsFilled(draft: AiServiceDraft): boolean {
  return (
    filled(draft.vendorId) &&
    filled(draft.baseUrl) &&
    filled(draft.modelId) &&
    filled(draft.secret)
  );
}

function hostsOk(draft: AiServiceDraft): boolean {
  if (draft.allowedHosts.length === 0 || !draft.allowedHosts.every(filled)) {
    return false;
  }
  const accepted = acceptServiceBaseUrl(draft.baseUrl);
  return (
    accepted !== undefined && hostAllowed(accepted.hostname, draft.allowedHosts)
  );
}

function filled(value: string): boolean {
  return value.length > 0;
}
