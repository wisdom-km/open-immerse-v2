import type { VendorRecord } from "../types.js";

const visionChat = {
  chat: true,
  vision: true,
  ocr: false,
  scoring: false,
  streaming: true,
} as const;

export const openaiVendor: VendorRecord = {
  vendorId: "openai",
  displayName: "OpenAI",
  endpoints: {
    chat: { format: "openai-chat", baseUrl: "https://api.openai.com/v1" },
  },
  allowedHosts: ["api.openai.com"],
  auth: { scheme: "bearer", secretSlot: "apiKey" },
  models: [
    {
      modelId: "gpt-6.3-astra",
      displayName: "GPT-6.3 Astra",
      capabilities: visionChat,
      billingUnit: "token",
    },
  ],
  extraHeaders: {},
  devEnvVars: { apiKey: "OPENAI_API_KEY" },
  verifiedAt: "2026-12-20",
  unverified: ["预置模型单价"],
};
