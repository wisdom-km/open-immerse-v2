// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";

import { bothAiCapabilitiesConfigured } from "../src/renderer/ai-service-status.js";
import { desktopReaderClient } from "../src/renderer/reader-client.js";

afterEach(() => {
  delete (window as unknown as { oi?: unknown }).oi;
});

it("treats the reader as configured only when both AI capabilities are set", () => {
  expect(
    bothAiCapabilitiesConfigured({
      multimodal: "configured",
      translation: "configured",
    }),
  ).toBe(true);
  expect(
    bothAiCapabilitiesConfigured({
      multimodal: "configured",
      translation: "unconfigured",
    }),
  ).toBe(false);
  expect(
    bothAiCapabilitiesConfigured({
      multimodal: "unconfigured",
      translation: "configured",
    }),
  ).toBe(false);
});

it("reads getAiServiceStatus instead of the parse-service channel", async () => {
  const host = window as unknown as {
    oi?: {
      settings: {
        getAiServiceStatus: () => Promise<{
          readonly ok: true;
          readonly value: {
            readonly multimodal: "configured";
            readonly translation: "unconfigured";
          };
        }>;
      };
    };
  };
  host.oi = {
    settings: {
      getAiServiceStatus: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            multimodal: "configured" as const,
            translation: "unconfigured" as const,
          },
        }),
    },
  };
  const view = await desktopReaderClient().readParseCapabilities();
  expect(view).toEqual({ ok: true, state: "unconfigured" });
});

it("reports configured after both capabilities are saved", async () => {
  const host = window as unknown as {
    oi?: {
      settings: {
        getAiServiceStatus: () => Promise<{
          readonly ok: true;
          readonly value: {
            readonly multimodal: "configured";
            readonly translation: "configured";
          };
        }>;
      };
    };
  };
  host.oi = {
    settings: {
      getAiServiceStatus: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            multimodal: "configured" as const,
            translation: "configured" as const,
          },
        }),
    },
  };
  const view = await desktopReaderClient().readParseCapabilities();
  expect(view).toEqual({ ok: true, state: "configured" });
});
