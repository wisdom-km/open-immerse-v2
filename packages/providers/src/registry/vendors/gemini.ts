import type { VendorRecord } from "../types.js";

const visionChat = {
  chat: true,
  vision: true,
  ocr: false,
  scoring: false,
  streaming: true,
} as const;

export const geminiVendor: VendorRecord = {
  vendorId: "gemini",
  displayName: "Google Gemini",
  endpoints: {
    chat: {
      format: "gemini-generate-content",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    },
    chatAlt: {
      format: "openai-chat",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    },
  },
  allowedHosts: ["generativelanguage.googleapis.com"],
  auth: { scheme: "x-goog-api-key", secretSlot: "apiKey" },
  models: [
    {
      modelId: "gemini-2.5-flash",
      displayName: "Gemini 2.5 Flash",
      capabilities: visionChat,
      billingUnit: "token",
    },
  ],
  extraHeaders: {},
  devEnvVars: { apiKey: "GEMINI_API_KEY" },
  verifiedAt: "2026-12-20",
  unverified: ["兼容端点与原生端点在用量与错误体上的差异", "预置模型单价"],
};
