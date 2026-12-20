import type { VendorRecord } from "../types.js";

export const ollamaVendor: VendorRecord = {
  vendorId: "ollama",
  displayName: "本机 Ollama",
  endpoints: {
    chat: { format: "openai-chat", baseUrl: "http://127.0.0.1:11434/v1" },
  },
  allowedHosts: ["127.0.0.1"],
  auth: { scheme: "bearer", secretSlot: "apiKey" },
  models: [],
  extraHeaders: {},
  devEnvVars: {},
  verifiedAt: "2026-12-20",
  unverified: ["各本地服务对 image_url 与 include_usage 的支持"],
};
