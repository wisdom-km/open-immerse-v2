import type { VendorRecord } from "../types.js";

const visionChat = {
  chat: true,
  vision: true,
  ocr: false,
  scoring: false,
  streaming: true,
} as const;

export const anthropicVendor: VendorRecord = {
  vendorId: "anthropic",
  displayName: "Anthropic",
  endpoints: {
    chat: {
      format: "anthropic-messages",
      baseUrl: "https://api.anthropic.com",
    },
  },
  allowedHosts: ["api.anthropic.com"],
  auth: { scheme: "bearer", secretSlot: "apiKey" },
  models: [
    {
      modelId: "claude-opus-5-5",
      displayName: "Claude Opus 5.5",
      capabilities: visionChat,
      billingUnit: "token",
    },
  ],
  extraHeaders: { "anthropic-version": "2026-10-21" },
  devEnvVars: { apiKey: "ANTHROPIC_API_KEY" },
  verifiedAt: "2026-12-20",
  unverified: ["用户的 Key 是否限定工作区由用户配置", "预置模型单价"],
};
