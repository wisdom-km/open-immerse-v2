import { expect, it } from "vitest";

import { createSettingsEgress } from "../../src/index.js";
import { createMemoryEgressRuntime } from "../../src/testing/memory-egress-runtime.js";

const HOST = "api.example.test";

it("asks and emits once when consent was never granted", async () => {
  const runtime = createMemoryEgressRuntime();
  const first = await runtime.egress.check.check({
    vendorId: "vendor-a",
    capability: "multimodal",
    host: HOST,
  });
  const second = await runtime.egress.check.check({
    vendorId: "vendor-a",
    capability: "translation",
    host: HOST,
  });
  expect(first).toBe("ask");
  expect(second).toBe("ask");
  expect(runtime.events).toHaveLength(1);
  expect(runtime.events[0]?.capabilities.map((item) => item.id)).toEqual([
    "multimodal",
    "translation",
  ]);
  expect(runtime.events[0]?.capabilities[0]?.sends).toEqual([
    "rendered_page_image",
  ]);
  expect(runtime.events[0]?.capabilities[1]?.sends).toEqual([
    "text_to_translate",
  ]);
  expect(runtime.events[0]?.isAddition).toBe(false);
});

it("allows later checks after a persistent grant", async () => {
  const runtime = createMemoryEgressRuntime();
  await runtime.egress.check.check({
    vendorId: "vendor-a",
    capability: "multimodal",
    host: HOST,
  });
  const requestId = runtime.events[0]?.requestId ?? "";
  expect(runtime.egress.answer({ requestId, granted: true })).toEqual({
    ok: true,
    value: { vendorId: "vendor-a" },
  });
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).toBe("allow");
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "translation",
      host: HOST,
    }),
  ).toBe("allow");
  expect(runtime.events).toHaveLength(1);
});

it("does not record unanswered consent and asks again", async () => {
  const runtime = createMemoryEgressRuntime();
  await runtime.egress.check.check({
    vendorId: "vendor-a",
    capability: "multimodal",
    host: HOST,
  });
  const requestId = runtime.events[0]?.requestId ?? "";
  expect(runtime.egress.answer({ requestId, granted: null })).toEqual({
    ok: true,
    value: { vendorId: "vendor-a" },
  });
  expect(runtime.store.consents()).toEqual([]);
  expect(runtime.egress.list()).toEqual({ ok: true, value: [] });
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).toBe("ask");
  expect(runtime.events).toHaveLength(2);
});

it("refuses later checks after deny and does not ask again", async () => {
  const runtime = createMemoryEgressRuntime();
  await runtime.egress.check.check({
    vendorId: "vendor-a",
    capability: "multimodal",
    host: HOST,
  });
  runtime.egress.answer({
    requestId: runtime.events[0]?.requestId ?? "",
    granted: false,
  });
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).toBe("refused");
  expect(runtime.events).toHaveLength(1);
  const listed = runtime.egress.list();
  expect(listed.ok).toBe(true);
  if (listed.ok) {
    expect(listed.value[0]).toEqual(
      expect.objectContaining({
        vendorId: "vendor-a",
      }),
    );
  }
});

it("asks again after withdraw without marking refused", async () => {
  const runtime = createMemoryEgressRuntime();
  await grantAll(runtime);
  expect(runtime.egress.withdraw({ vendorId: "vendor-a" })).toEqual({
    ok: true,
    value: { vendorId: "vendor-a" },
  });
  expect(runtime.store.consents()).toEqual([]);
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).toBe("ask");
});

it("returns consent_not_granted when withdraw has no grant", () => {
  const runtime = createMemoryEgressRuntime();
  expect(runtime.egress.withdraw({ vendorId: "vendor-a" })).toEqual({
    ok: false,
    error: { code: "consent_not_granted" },
  });
});

it("asks again when the host or sends change", async () => {
  const runtime = createMemoryEgressRuntime();
  await grantAll(runtime);
  runtime.catalog.setVendor({
    vendorId: "vendor-a",
    providerName: "vendor-a",
    allowedHosts: ["api.example.test", "other.example.test"],
    capabilities: [
      {
        id: "multimodal",
        name: "多模态",
        sends: ["rendered_page_image", "text_to_translate"],
      },
      {
        id: "translation",
        name: "翻译",
        sends: ["text_to_translate"],
      },
    ],
  });
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: "other.example.test",
    }),
  ).toBe("ask");
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).toBe("ask");
});

it("asks when the host is outside allowedHosts", async () => {
  const runtime = createMemoryEgressRuntime();
  await grantAll(runtime);
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "translation",
      host: "evil.example.test",
    }),
  ).toBe("ask");
});

it("allows an out-of-allowlist host after its own grant without overwriting the original record", async () => {
  const runtime = createMemoryEgressRuntime();
  await grantAll(runtime);
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: "evil.example.test",
    }),
  ).toBe("ask");
  const evilRequest = runtime.events[1]?.requestId ?? "";
  expect(
    runtime.egress.answer({ requestId: evilRequest, granted: true }),
  ).toEqual({
    ok: true,
    value: { vendorId: "vendor-a" },
  });
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: "evil.example.test",
    }),
  ).toBe("allow");
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).toBe("allow");
  expect(
    runtime.store
      .consents()
      .filter((row) => row.capability === "multimodal")
      .map((row) => row.host)
      .sort(),
  ).toEqual(["api.example.test", "evil.example.test"]);
});

it("returns ask when the consent store throws", async () => {
  const runtime = createMemoryEgressRuntime();
  const throwing = {
    ...runtime.store,
    promptEnabled() {
      throw new Error("storage");
    },
  };
  const egress = createSettingsEgress({
    store: throwing,
    catalog: runtime.catalog,
    events: {
      consentRequired() {
        return;
      },
    },
    ids: {
      next() {
        return "req-throw";
      },
    },
    clock: {
      nowIso() {
        return "2026-12-20T00:00:00.000Z";
      },
    },
  });
  await expect(
    egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).resolves.toBe("ask");
});

it("allows loopback and disabled prompt without asking", async () => {
  const runtime = createMemoryEgressRuntime();
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: "127.0.0.1",
    }),
  ).toBe("allow");
  expect(runtime.events).toHaveLength(0);
  runtime.egress.setPrompt({ enabled: false });
  expect(runtime.egress.promptEnabled()).toBe(false);
  expect(
    await runtime.egress.check.check({
      vendorId: "vendor-a",
      capability: "multimodal",
      host: HOST,
    }),
  ).toBe("allow");
  expect(runtime.events).toHaveLength(0);
});

it("returns unknown_request for a second answer", async () => {
  const runtime = createMemoryEgressRuntime();
  await runtime.egress.check.check({
    vendorId: "vendor-a",
    capability: "multimodal",
    host: HOST,
  });
  const requestId = runtime.events[0]?.requestId ?? "";
  runtime.egress.answer({ requestId, granted: true });
  expect(runtime.egress.answer({ requestId, granted: true })).toEqual({
    ok: false,
    error: { code: "unknown_request" },
  });
});

it("defaults the prompt switch to on", () => {
  const runtime = createMemoryEgressRuntime();
  expect(runtime.egress.promptEnabled()).toBe(true);
  expect(createSettingsEgress).toBeTypeOf("function");
});

async function grantAll(
  runtime: ReturnType<typeof createMemoryEgressRuntime>,
): Promise<void> {
  await runtime.egress.check.check({
    vendorId: "vendor-a",
    capability: "multimodal",
    host: HOST,
  });
  runtime.egress.answer({
    requestId: runtime.events[0]?.requestId ?? "",
    granted: true,
  });
}
