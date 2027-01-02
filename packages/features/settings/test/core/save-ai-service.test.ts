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

it("saves term-extraction into its own slot without changing status fields", () => {
  const store = createMemoryAiServiceStore();
  const secrets = createMemorySecretStore();
  const saved = createSaveAiService({ store, secrets })({
    ...draft,
    capability: "term-extraction",
  });
  expect(saved.ok).toBe(true);
  expect(secrets.plain("ai_term_extraction")).toBe(SECRET);
  expect(secrets.plain("ai_multimodal")).toBeUndefined();
  expect(createGetAiServiceStatus({ store, secrets })({})).toEqual({
    ok: true,
    value: {
      multimodal: "unconfigured",
      translation: "unconfigured",
      termExtraction: "configured",
      qa: "unconfigured",
    },
  });
  const binding = createGetAiService({ store, secrets })({
    capability: "term-extraction",
  });
  expect(binding.ok && binding.value?.capability).toBe("term-extraction");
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
    value: {
      multimodal: "configured",
      translation: "configured",
      termExtraction: "unconfigured",
      qa: "unconfigured",
    },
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

it("rejects baseUrl that carries credentials, query, hash, or a forbidden scheme", () => {
  const store = createMemoryAiServiceStore();
  const secrets = createMemorySecretStore();
  const save = createSaveAiService({ store, secrets });
  const rejected = [
    "https://user:oitest_url_password@api.example.test/v1",
    "https://api.example.test/v1?key=oitest_query_secret",
    "https://api.example.test/v1#oitest_hash_secret",
    "http://api.example.test/v1",
    "file:///tmp/oitest",
    "ftp://api.example.test/v1",
  ];
  for (const baseUrl of rejected) {
    expect(save({ ...draft, baseUrl })).toEqual({
      ok: false,
      error: { code: "save_failed" },
    });
    expect(store.row("multimodal")).toBeNull();
  }
  expect(
    save({
      ...draft,
      baseUrl: "http://127.0.0.1:11434/v1",
      allowedHosts: ["127.0.0.1"],
    }).ok,
  ).toBe(true);
});

it("rejects a backslash baseUrl that WHATWG would send to another host", () => {
  const store = createMemoryAiServiceStore();
  const secrets = createMemorySecretStore();
  expect(
    createSaveAiService({ store, secrets })({
      ...draft,
      baseUrl: "https://evil.test\\@api.example.test/",
    }),
  ).toEqual({ ok: false, error: { code: "save_failed" } });
  expect(store.row("multimodal")).toBeNull();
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
