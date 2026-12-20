import { expect, it } from "vitest";

import {
  createGetAiService,
  createGetAiServiceStatus,
  createSaveAiService,
  createSaveParseService,
} from "../../src/index.js";
import type { AiServiceDraft } from "../../src/pure.js";
import { createMemoryAiServiceStore } from "../../src/testing/memory-ai-service-store.js";
import {
  createMemoryParseServiceStore,
  createMemorySecretStore,
} from "../../src/testing/memory-parse-service.js";

const SECRET = "oitest_ai_service_key";

const draft: AiServiceDraft = {
  capability: "multimodal",
  vendorId: "vendor-a",
  format: "openai-chat",
  baseUrl: "https://api.example.test/v1",
  modelId: "model-a",
  allowedHosts: ["api.example.test"],
  secret: SECRET,
};

it("saves each chat format and returns a binding without secrets", () => {
  for (const format of [
    "openai-chat",
    "anthropic-messages",
    "gemini-generate-content",
  ] as const) {
    const store = createMemoryAiServiceStore();
    const secrets = createMemorySecretStore();
    const save = createSaveAiService({ store, secrets });
    const saved = save({ ...draft, format });
    expect(saved.ok).toBe(true);
    if (!saved.ok) {
      return;
    }
    expect(saved.value).toEqual({
      capability: "multimodal",
      vendorId: "vendor-a",
      format,
      baseUrl: "https://api.example.test/v1",
      modelId: "model-a",
      allowedHosts: ["api.example.test"],
    });
    const encoded = JSON.stringify(saved);
    expect(encoded).not.toContain(SECRET);
    expect(encoded).not.toContain("secretRef");
    expect(encoded).not.toContain("credentialSlot");
    expect(encoded).not.toContain("ai_multimodal");
    expect(secrets.plain("ai_multimodal")).toBe(SECRET);
  }
});

it("reports configured status without leaking slots or secrets", () => {
  const store = createMemoryAiServiceStore();
  const secrets = createMemorySecretStore();
  createSaveAiService({ store, secrets })(draft);
  createSaveAiService({ store, secrets })({
    ...draft,
    capability: "translation",
    format: "anthropic-messages",
  });
  const status = createGetAiServiceStatus({ store, secrets })({});
  expect(status).toEqual({
    ok: true,
    value: { multimodal: "configured", translation: "configured" },
  });
  const binding = createGetAiService({ store, secrets })({
    capability: "translation",
  });
  expect(binding.ok && binding.value?.format).toBe("anthropic-messages");
  const encoded = JSON.stringify({ status, binding });
  expect(encoded).not.toContain(SECRET);
  expect(encoded).not.toContain("secretRef");
  expect(encoded).not.toContain("credentialSlot");
  expect(encoded).not.toContain("ai_translation");
});

it("rejects a non-chat format and keeps parse save working", () => {
  const aiStore = createMemoryAiServiceStore();
  const parseStore = createMemoryParseServiceStore();
  const secrets = createMemorySecretStore();
  expect(
    createSaveAiService({ store: aiStore, secrets })({
      ...draft,
      format: "baidu-ocr",
    }),
  ).toEqual({ ok: false, error: { code: "save_failed" } });
  expect(aiStore.row("multimodal")).toBeNull();
  expect(
    createSaveParseService({ store: parseStore, secrets })({
      vendorId: "vendor",
      format: "openai",
      baseUrl: "https://example.test",
      modelId: "model",
      allowedHosts: ["example.test"],
      secret: "oitest_parse_service_key",
    }),
  ).toEqual({ ok: true, value: { state: "configured" } });
});

it("does not write metadata when the key cannot be stored", () => {
  const store = createMemoryAiServiceStore();
  const secrets = createMemorySecretStore();
  secrets.failNextPut("secret_unavailable");
  expect(createSaveAiService({ store, secrets })(draft)).toEqual({
    ok: false,
    error: { code: "secret_unavailable" },
  });
  expect(store.row("multimodal")).toBeNull();
});
