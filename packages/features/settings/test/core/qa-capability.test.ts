import { expect, it } from "vitest";

import {
  createGetAiService,
  createGetAiServiceStatus,
  createSaveAiService,
  createSettingsEgress,
} from "../../src/index.js";
import {
  asCapability,
  capabilitySendProfile,
  credentialSlotFor,
  type AiServiceDraft,
} from "../../src/pure.js";
import { createMemoryAiServiceStore } from "../../src/testing/memory-ai-service-store.js";
import {
  createMemoryEgressCatalog,
  vendorView,
} from "../../src/testing/memory-egress-catalog.js";
import { createMemoryEgressStore } from "../../src/testing/memory-egress-store.js";
import { createMemorySecretStore } from "../../src/testing/memory-parse-service.js";

const SECRET = "oitest_ai_service_key";

const draft: AiServiceDraft = {
  capability: "qa",
  vendorId: "vendor-qa",
  format: "openai-chat",
  baseUrl: "https://api.example.test/v1",
  modelId: "model-qa",
  allowedHosts: ["api.example.test"],
  secret: SECRET,
};

it("asCapability accepts qa and rejects unknown names", () => {
  expect(asCapability("qa")).toBe("qa");
  expect(asCapability("translation")).toBe("translation");
  expect(asCapability("writing")).toBeUndefined();
});

it("credentialSlotFor keeps qa isolated from translation", () => {
  expect(credentialSlotFor("qa")).toBe("ai_qa");
  expect(credentialSlotFor("translation")).toBe("ai_translation");
  expect(credentialSlotFor("qa")).not.toBe(credentialSlotFor("translation"));
});

it("saves qa into its own slot without using the translation credential", () => {
  const store = createMemoryAiServiceStore();
  const secrets = createMemorySecretStore();
  const save = createSaveAiService({ store, secrets });
  expect(
    save({
      ...draft,
      capability: "translation",
      vendorId: "vendor-tr",
      secret: "oitest_translation_key",
    }).ok,
  ).toBe(true);
  expect(save(draft).ok).toBe(true);
  expect(secrets.plain("ai_qa")).toBe(SECRET);
  expect(secrets.plain("ai_translation")).toBe("oitest_translation_key");
  expect(store.row("qa")?.credentialSlot).toBe("ai_qa");
  expect(store.row("translation")?.credentialSlot).toBe("ai_translation");
  expect(createGetAiServiceStatus({ store, secrets })({})).toEqual({
    ok: true,
    value: {
      multimodal: "unconfigured",
      translation: "configured",
      termExtraction: "unconfigured",
      qa: "configured",
    },
  });
  const binding = createGetAiService({ store, secrets })({ capability: "qa" });
  expect(binding.ok && binding.value?.capability).toBe("qa");
  expect(JSON.stringify(binding)).not.toContain(SECRET);
  expect(JSON.stringify(binding)).not.toContain("ai_qa");
});

it("reports qa unconfigured until its own key is stored", () => {
  const store = createMemoryAiServiceStore();
  const secrets = createMemorySecretStore();
  createSaveAiService({ store, secrets })({
    ...draft,
    capability: "translation",
  });
  expect(createGetAiServiceStatus({ store, secrets })({})).toEqual({
    ok: true,
    value: {
      multimodal: "unconfigured",
      translation: "configured",
      termExtraction: "unconfigured",
      qa: "unconfigured",
    },
  });
});

it("lists qa egress as 问答上下文", async () => {
  expect(capabilitySendProfile("qa")).toEqual({
    id: "qa",
    name: "问答",
    sends: ["qa_context"],
  });
  const events: {
    capabilities: readonly { id: string; sends: readonly string[] }[];
  }[] = [];
  const egress = createSettingsEgress({
    store: createMemoryEgressStore(),
    catalog: createMemoryEgressCatalog([vendorView("vendor-qa", ["qa"])]),
    events: {
      consentRequired(payload) {
        events.push(payload);
      },
    },
    ids: { next: () => "req-qa" },
    clock: { nowIso: () => "2027-01-02T00:00:00.000Z" },
  });
  expect(
    await egress.check.check({
      vendorId: "vendor-qa",
      capability: "qa",
      host: "api.example.test",
    }),
  ).toBe("ask");
  expect(events[0]?.capabilities).toEqual([
    { id: "qa", name: "问答", sends: ["qa_context"] },
  ]);
});
