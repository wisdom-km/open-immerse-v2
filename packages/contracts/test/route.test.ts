import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import {
  FIRST_VERSION_DEFAULT_PRESET_ID,
  bboxAlignResultSchema,
  multimodalOnlyRouteConfig,
  pageTextLayerExtractSchema,
  routeConfigSchema,
  wholePageBlockSchema,
  wholePageRecognitionSchema,
  type RouteConfig,
  type WholePageBlock,
  type WholePageRecognition,
} from "../src/route.js";
import {
  FIRST_VERSION_DEFAULT_PRESET_ID as exportedDefault,
  multimodalOnlyRouteConfig as exportedPreset,
} from "../src/index.js";

it("defaults the first-version preset to multimodal-only", () => {
  expect(FIRST_VERSION_DEFAULT_PRESET_ID).toBe("multimodal-only");
  expect(exportedDefault).toBe("multimodal-only");
  expect(multimodalOnlyRouteConfig.presetId).toBe("multimodal-only");
  expect(exportedPreset.layout).toBeNull();
  expect(Value.Check(routeConfigSchema, multimodalOnlyRouteConfig)).toBe(true);
});

it("keeps the four preset ids and leaves layout combination checks to route-config", () => {
  expect(
    Value.Check(routeConfigSchema, {
      ...multimodalOnlyRouteConfig,
      layout: { enabled: true, deployment: "local" },
    }),
  ).toBe(true);
  expectTypeOf<RouteConfig["presetId"]>().toEqualTypeOf<
    | "multimodal-layout"
    | "multimodal-only"
    | "ocr-layout"
    | "ocr-layout-jev"
    | null
  >();
});

it("accepts a whole-page block with a null bbox and rejects extra fields", () => {
  const block = {
    blockId: "b1",
    kind: "paragraph",
    text: "Hello",
    latex: null,
    bbox: null,
  };
  expect(Value.Check(wholePageBlockSchema, block)).toBe(true);
  expect(Value.Check(wholePageBlockSchema, { ...block, number: "1" })).toBe(
    false,
  );
  expectTypeOf<WholePageBlock["bbox"]>().toEqualTypeOf<
    WholePageRecognition["blocks"][number]["bbox"]
  >();
});

it("accepts a whole-page recognition payload for page 1", () => {
  expect(
    Value.Check(wholePageRecognitionSchema, {
      page: 1,
      blocks: [
        {
          blockId: "b1",
          kind: "formula_display",
          text: null,
          latex: "E=mc^2",
          bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.05 },
        },
      ],
    }),
  ).toBe(true);
  expect(
    Value.Check(wholePageRecognitionSchema, {
      page: 0,
      blocks: [],
    }),
  ).toBe(false);
});

it("accepts a text-layer extract and a bbox-align result", () => {
  expect(
    Value.Check(pageTextLayerExtractSchema, {
      page: 1,
      textLayer: "trusted",
      glyphs: [
        { text: "A", bbox: { x: 0.1, y: 0.1, width: 0.02, height: 0.02 } },
      ],
    }),
  ).toBe(true);
  expect(
    Value.Check(bboxAlignResultSchema, {
      page: 1,
      blocks: [
        {
          blockId: "b1",
          kind: "paragraph",
          text: "Hello",
          latex: null,
          bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.05 },
          alignedBBox: { x: 0.11, y: 0.21, width: 0.28, height: 0.04 },
          alignment: "aligned",
        },
      ],
    }),
  ).toBe(true);
  expect(
    Value.Check(bboxAlignResultSchema, {
      page: 1,
      blocks: [
        {
          blockId: "b1",
          kind: "paragraph",
          text: "Hello",
          latex: null,
          bbox: null,
          alignedBBox: null,
          alignment: "page_level",
          number: "1",
        },
      ],
    }),
  ).toBe(false);
});
