import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import {
  aiServiceCapabilitySchema,
  chatApiFormatSchema,
  providerRegistryRecordSchema,
  type AiServiceCapability,
  type ChatApiFormat,
} from "../src/provider-config.js";
import {
  getAiServiceStatus,
  saveAiService,
  settingsAiIpc,
} from "../src/ipc/settings-ai.js";
import { saveParseService } from "../src/ipc/settings-parse.js";

it("lists multimodal, translation, and term-extraction capabilities", () => {
  expectTypeOf<
    Exclude<
      AiServiceCapability,
      "multimodal" | "translation" | "term-extraction"
    >
  >().toBeNever();
  expect(Value.Check(aiServiceCapabilitySchema, "term-extraction")).toBe(true);
  expect(Value.Check(aiServiceCapabilitySchema, "qa")).toBe(false);
});

it("lists the three chat API formats and no others", () => {
  expectTypeOf<
    Exclude<
      ChatApiFormat,
      "openai-chat" | "anthropic-messages" | "gemini-generate-content"
    >
  >().toBeNever();
  expect(Value.Check(chatApiFormatSchema, "openai-chat")).toBe(true);
  expect(Value.Check(chatApiFormatSchema, "baidu-ocr")).toBe(false);
});

it("accepts a registry record without a secret", () => {
  expect(
    Value.Check(providerRegistryRecordSchema, {
      vendorId: "openai",
      format: "openai-chat",
      baseUrl: "https://api.openai.com/v1",
      allowedHosts: ["api.openai.com"],
      modelId: "gpt-4.1",
      capabilities: {
        chat: true,
        vision: true,
        ocr: false,
        scoring: false,
        streaming: true,
      },
      credentialSlot: "openai",
    }),
  ).toBe(true);
});

it("keeps AI service commands unexposed and parse save format open", () => {
  for (const descriptor of settingsAiIpc) {
    expect(descriptor.expose).toBe(false);
  }
  expect(saveAiService.expose).toBe(false);
  expect(getAiServiceStatus.expose).toBe(false);
  expect(saveParseService.expose).toBe(true);
  expect(
    Value.Check(saveParseService.request, {
      vendorId: "vendor",
      format: "format",
      baseUrl: "https://example.test",
      modelId: "model",
      allowedHosts: ["example.test"],
      secret: "x",
    }),
  ).toBe(true);
});

it("rejects an AI service save that uses a non-chat format", () => {
  expect(
    Value.Check(saveAiService.request, {
      capability: "translation",
      vendorId: "openai",
      format: "openai-chat",
      baseUrl: "https://api.openai.com/v1",
      modelId: "gpt-4.1",
      allowedHosts: ["api.openai.com"],
      secret: "x",
    }),
  ).toBe(true);
  expect(
    Value.Check(saveAiService.request, {
      capability: "term-extraction",
      vendorId: "openai",
      format: "openai-chat",
      baseUrl: "https://api.openai.com/v1",
      modelId: "gpt-4.1",
      allowedHosts: ["api.openai.com"],
      secret: "x",
    }),
  ).toBe(true);
  expect(
    Value.Check(saveAiService.request, {
      capability: "translation",
      vendorId: "baidu",
      format: "baidu-ocr",
      baseUrl: "https://example.test",
      modelId: "ocr",
      allowedHosts: ["example.test"],
      secret: "x",
    }),
  ).toBe(false);
});
