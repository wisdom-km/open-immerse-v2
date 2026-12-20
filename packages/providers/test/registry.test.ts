import { expect, it } from "vitest";

import {
  findVendor,
  listPresets,
  validateRegistry,
} from "../src/registry/registry.js";
import type { VendorRecord } from "../src/registry/types.js";
import { openaiVendor } from "../src/registry/vendors/openai.js";

it("accepts every built-in registry record when validateRegistry runs", () => {
  expect(validateRegistry()).toEqual([]);
  for (const preset of listPresets()) {
    expect(preset.vendorId.length).toBeGreaterThan(0);
    expect(preset.format.length).toBeGreaterThan(0);
    expect(preset.baseUrl.length).toBeGreaterThan(0);
    expect(preset.allowedHosts.length).toBeGreaterThan(0);
    expect(preset.modelId.length).toBeGreaterThan(0);
    expect(preset.credentialSlot.length).toBeGreaterThan(0);
    expect(preset).not.toHaveProperty("secret");
    expect(JSON.stringify(preset)).not.toContain("oitest_");
  }
});

it("defaults Gemini to gemini-generate-content and keeps an openai-chat alternate", () => {
  const gemini = findVendor("gemini");
  expect(gemini?.endpoints.chat.format).toBe("gemini-generate-content");
  expect(gemini?.endpoints.chatAlt?.format).toBe("openai-chat");
  const preset = listPresets().find((item) => item.vendorId === "gemini");
  expect(preset?.format).toBe("gemini-generate-content");
});

it("fails a registry record whose capabilities exceed the chat format", () => {
  const broken: VendorRecord = {
    ...openaiVendor,
    models: [
      {
        modelId: "broken",
        capabilities: {
          chat: true,
          vision: true,
          ocr: true,
          scoring: false,
          streaming: true,
        },
        billingUnit: "token",
      },
    ],
  };
  expect(validateRegistry([broken]).length).toBeGreaterThan(0);
});

it("fails a registry record whose baseUrl host is outside allowedHosts", () => {
  const broken: VendorRecord = {
    ...openaiVendor,
    endpoints: {
      chat: { format: "openai-chat", baseUrl: "https://evil.example/v1" },
    },
  };
  expect(validateRegistry([broken]).length).toBeGreaterThan(0);
});
