import type { VendorRecord } from "../types.js";

export const qianfanVendor: VendorRecord = {
  vendorId: "qianfan",
  displayName: "百度智能云千帆",
  endpoints: {
    chat: {
      format: "openai-chat",
      baseUrl: "https://qianfan.baidubce.com/v2",
    },
  },
  allowedHosts: ["qianfan.baidubce.com"],
  auth: { scheme: "bearer", secretSlot: "apiKey" },
  models: [],
  extraHeaders: {},
  devEnvVars: { apiKey: "QIANFAN_API_KEY" },
  verifiedAt: "2026-12-20",
  unverified: [
    "预置对话模型清单与单价",
    "detail 与 stream_options.include_usage 的逐模型支持清单",
  ],
};
