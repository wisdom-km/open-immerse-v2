import type { ProviderRegistryRecord } from "@oi/contracts";

import { listVendors } from "../registry/registry.js";
import type { VendorRecord } from "../registry/types.js";
import {
  TEST_KEY,
  anthropicRecord,
  geminiRecord,
  openaiRecord,
} from "./fixtures.js";
import { readFixtureJson, readFixtureText } from "./load-fixture.js";
import type { ChatContractTarget, ContractErrorCase } from "./suite-target.js";

const OPENAI_ERRORS: readonly ContractErrorCase[] = [
  {
    status: 401,
    body: readFixtureJson("openai-chat-baseline", "error-401.json"),
    kind: "auth",
    vendorCode: "invalid_api_key",
  },
  {
    status: 429,
    body: readFixtureJson("openai-chat-baseline", "error-429.json"),
    headers: { "retry-after": "2" },
    kind: "rate_limited",
    vendorCode: "rate_limit_exceeded",
  },
  {
    status: 503,
    body: readFixtureJson("openai-chat-baseline", "error-503.json"),
    kind: "service_failed",
  },
];

export function openaiChatTarget(): ChatContractTarget {
  return {
    name: "openai-chat",
    format: "openai-chat",
    record: openaiRecord(),
    authHeaders: { authorization: `Bearer ${TEST_KEY}` },
    successJson: readFixtureJson("openai-chat-baseline", "chat-success.json"),
    successTokens: 9,
    streamSse: readFixtureText("openai-chat-baseline", "chat-stream.sse"),
    streamDeltas: ["你", "好"],
    streamTokens: 4,
    visionNeedle: "data:image/png;base64,",
    errors: OPENAI_ERRORS,
  };
}

export function anthropicMessagesTarget(): ChatContractTarget {
  return {
    name: "anthropic-messages",
    format: "anthropic-messages",
    record: anthropicRecord(),
    authHeaders: { authorization: `Bearer ${TEST_KEY}` },
    successJson: readFixtureJson("anthropic", "messages-success.json"),
    successTokens: 5,
    streamSse: readFixtureText("anthropic", "messages-stream.sse"),
    streamDeltas: ["Hi"],
    streamTokens: 16,
    visionNeedle: '"type":"base64"',
    errors: [
      {
        status: 401,
        body: readFixtureJson("anthropic", "error-401.json"),
        kind: "auth",
        vendorCode: "authentication_error",
      },
      {
        status: 413,
        body: readFixtureJson("anthropic", "error-413.json"),
        kind: "too_large",
        vendorCode: "request_too_large",
      },
      {
        status: 429,
        body: readFixtureJson("anthropic", "error-429.json"),
        kind: "rate_limited",
        vendorCode: "rate_limit_error",
      },
    ],
  };
}

export function geminiGenerateTarget(): ChatContractTarget {
  return {
    name: "gemini-generate-content",
    format: "gemini-generate-content",
    record: geminiRecord(),
    authHeaders: { "x-goog-api-key": TEST_KEY },
    successJson: readFixtureJson("gemini", "generate-success.json"),
    successTokens: 4,
    streamSse: readFixtureText("gemini", "generate-stream.sse"),
    streamDeltas: ["A", "B"],
    streamTokens: 5,
    visionNeedle: "inlineData",
    errors: [
      {
        status: 401,
        body: readFixtureJson("gemini", "error-401.json"),
        kind: "auth",
        vendorCode: "UNAUTHENTICATED",
      },
      {
        status: 429,
        body: readFixtureJson("gemini", "error-429.json"),
        kind: "rate_limited",
        vendorCode: "RESOURCE_EXHAUSTED",
      },
    ],
  };
}

export function registryContractTargets(): readonly ChatContractTarget[] {
  return listVendors().map((vendor) => targetForVendor(vendor));
}

function targetForVendor(vendor: VendorRecord): ChatContractTarget {
  const record = recordForVendor(vendor);
  if (record.format === "anthropic-messages") {
    return { ...anthropicMessagesTarget(), name: vendor.vendorId, record };
  }
  if (record.format === "gemini-generate-content") {
    return { ...geminiGenerateTarget(), name: vendor.vendorId, record };
  }
  const errors =
    vendor.vendorId === "qianfan"
      ? [
          {
            status: 401,
            body: readFixtureJson("qianfan", "error-401.json"),
            kind: "auth" as const,
            vendorCode: "invalid_api_key",
          },
          ...OPENAI_ERRORS.filter((item) => item.status !== 401),
        ]
      : OPENAI_ERRORS;
  return {
    ...openaiChatTarget(),
    name: vendor.vendorId,
    record,
    errors,
  };
}

function recordForVendor(vendor: VendorRecord): ProviderRegistryRecord {
  const preset = vendor.models[0];
  return {
    vendorId: vendor.vendorId,
    format: vendor.endpoints.chat.format,
    baseUrl: vendor.endpoints.chat.baseUrl,
    allowedHosts: [...vendor.allowedHosts],
    modelId: preset?.modelId ?? "contract-model",
    capabilities: preset?.capabilities ?? {
      chat: true,
      vision: false,
      ocr: false,
      scoring: false,
      streaming: true,
    },
    credentialSlot: vendor.auth.secretSlot,
  };
}
