import type {
  ChatApiFormat,
  ModelCapabilities,
  ModelPreset,
} from "@oi/contracts";

import type { AuthScheme } from "../auth/headers.js";

export type VendorEndpoint = Readonly<{
  format: ChatApiFormat;
  baseUrl: string;
}>;

export type VendorRecord = Readonly<{
  vendorId: string;
  displayName: string;
  endpoints: Readonly<{
    chat: VendorEndpoint;
    chatAlt?: VendorEndpoint;
  }>;
  allowedHosts: readonly string[];
  auth: Readonly<{ scheme: AuthScheme; secretSlot: string }>;
  models: readonly ModelPreset[];
  extraHeaders: Readonly<Record<string, string>>;
  devEnvVars: Readonly<Record<string, string>>;
  verifiedAt: string;
  unverified: readonly string[];
}>;

export type FormatSupport = Readonly<{
  chat: boolean;
  vision: boolean;
  ocr: boolean;
  scoring: boolean;
  streaming: boolean;
}>;

export const CHAT_FORMAT_SUPPORT: FormatSupport = {
  chat: true,
  vision: true,
  ocr: false,
  scoring: false,
  streaming: true,
};

export function capabilitiesWithinFormat(
  capabilities: ModelCapabilities,
  support: FormatSupport,
): boolean {
  return (
    (!capabilities.chat || support.chat) &&
    (!capabilities.vision || support.vision) &&
    (!capabilities.ocr || support.ocr) &&
    (!capabilities.scoring || support.scoring) &&
    (!capabilities.streaming || support.streaming)
  );
}
