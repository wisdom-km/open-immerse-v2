import type { VendorRecord } from "../types.js";

export const zhipuVendor: VendorRecord = {
  vendorId: "zhipu",
  displayName: "智谱开放平台",
  endpoints: {
    chat: {
      format: "openai-chat",
      baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    },
  },
  allowedHosts: ["open.bigmodel.cn"],
  auth: { scheme: "bearer", secretSlot: "apiKey" },
  models: [],
  extraHeaders: {},
  devEnvVars: { apiKey: "ZHIPU_API_KEY" },
  verifiedAt: "2026-12-20",
  unverified: ["预置对话模型清单与单价"],
};
