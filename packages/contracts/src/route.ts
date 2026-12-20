import { Type, type Static } from "@sinclair/typebox";

const closed = { additionalProperties: false } as const;

/** 第一版默认预设。正式全局默认仍等 M0。 */
export const FIRST_VERSION_DEFAULT_PRESET_ID = "multimodal-only" as const;

export const routePresetIdSchema = Type.Union([
  Type.Literal("multimodal-layout"),
  Type.Literal("multimodal-only"),
  Type.Literal("ocr-layout"),
  Type.Literal("ocr-layout-jev"),
]);

export const layoutDeploymentSchema = Type.Union([
  Type.Literal("local"),
  Type.Literal("remote"),
  Type.Literal("api"),
]);

export const recognitionSourceSchema = Type.Union([
  Type.Literal("multimodal"),
  Type.Literal("cloud-ocr"),
  Type.Literal("engine-a"),
  Type.Literal("engine-b"),
  Type.Literal("arxiv"),
]);

export const judgmentKindSchema = Type.Union([
  Type.Literal("jev"),
  Type.Literal("program-check"),
  Type.Literal("source-check"),
]);

export const routeLayoutSchema = Type.Union([
  Type.Object(
    {
      enabled: Type.Boolean(),
      deployment: layoutDeploymentSchema,
    },
    closed,
  ),
  Type.Null(),
]);

export const routeConfigSchema = Type.Object(
  {
    schemaVersion: Type.Literal(1),
    presetId: Type.Union([routePresetIdSchema, Type.Null()]),
    layout: routeLayoutSchema,
    recognition: Type.Array(recognitionSourceSchema),
    judgment: Type.Array(judgmentKindSchema),
    fallback: Type.Literal("crop-then-placeholder"),
  },
  closed,
);

/** 第一版「仅多模态」预设。版面关，整页多模态，程序核对，不含 Jev。 */
export const multimodalOnlyRouteConfig = {
  schemaVersion: 1,
  presetId: "multimodal-only",
  layout: null,
  recognition: ["multimodal", "arxiv"],
  judgment: ["program-check", "source-check"],
  fallback: "crop-then-placeholder",
} as const satisfies Static<typeof routeConfigSchema>;

export const normalizedBBoxSchema = Type.Object(
  {
    x: Type.Number({ minimum: 0, maximum: 1 }),
    y: Type.Number({ minimum: 0, maximum: 1 }),
    width: Type.Number({ minimum: 0, maximum: 1 }),
    height: Type.Number({ minimum: 0, maximum: 1 }),
  },
  closed,
);

export const wholePageBlockKindSchema = Type.Union([
  Type.Literal("paragraph"),
  Type.Literal("heading"),
  Type.Literal("formula_inline"),
  Type.Literal("formula_display"),
  Type.Literal("figure"),
  Type.Literal("table"),
  Type.Literal("caption"),
  Type.Literal("other"),
]);

export const wholePageBlockSchema = Type.Object(
  {
    blockId: Type.String({ minLength: 1 }),
    kind: wholePageBlockKindSchema,
    text: Type.Union([Type.String(), Type.Null()]),
    latex: Type.Union([Type.String(), Type.Null()]),
    bbox: Type.Union([normalizedBBoxSchema, Type.Null()]),
  },
  closed,
);

export const wholePageRecognitionSchema = Type.Object(
  {
    page: Type.Integer({ minimum: 1 }),
    blocks: Type.Array(wholePageBlockSchema),
  },
  closed,
);

export const textLayerGlyphSchema = Type.Object(
  {
    text: Type.String(),
    bbox: normalizedBBoxSchema,
  },
  closed,
);

export const pageTextLayerExtractSchema = Type.Object(
  {
    page: Type.Integer({ minimum: 1 }),
    textLayer: Type.Union([
      Type.Literal("trusted"),
      Type.Literal("untrusted"),
      Type.Literal("none"),
    ]),
    glyphs: Type.Array(textLayerGlyphSchema),
  },
  closed,
);

export const bboxAlignKindSchema = Type.Union([
  Type.Literal("aligned"),
  Type.Literal("page_level"),
  Type.Literal("unaligned"),
]);

export const alignedWholePageBlockSchema = Type.Object(
  {
    blockId: Type.String({ minLength: 1 }),
    kind: wholePageBlockKindSchema,
    text: Type.Union([Type.String(), Type.Null()]),
    latex: Type.Union([Type.String(), Type.Null()]),
    bbox: Type.Union([normalizedBBoxSchema, Type.Null()]),
    alignedBBox: Type.Union([normalizedBBoxSchema, Type.Null()]),
    alignment: bboxAlignKindSchema,
  },
  closed,
);

export const bboxAlignResultSchema = Type.Object(
  {
    page: Type.Integer({ minimum: 1 }),
    blocks: Type.Array(alignedWholePageBlockSchema),
  },
  closed,
);

export type RoutePresetId = Static<typeof routePresetIdSchema>;
export type RouteConfig = Static<typeof routeConfigSchema>;
export type NormalizedBBox = Static<typeof normalizedBBoxSchema>;
export type WholePageBlockKind = Static<typeof wholePageBlockKindSchema>;
export type WholePageBlock = Static<typeof wholePageBlockSchema>;
export type WholePageRecognition = Static<typeof wholePageRecognitionSchema>;
export type TextLayerGlyph = Static<typeof textLayerGlyphSchema>;
export type PageTextLayerExtract = Static<typeof pageTextLayerExtractSchema>;
export type BboxAlignKind = Static<typeof bboxAlignKindSchema>;
export type AlignedWholePageBlock = Static<typeof alignedWholePageBlockSchema>;
export type BboxAlignResult = Static<typeof bboxAlignResultSchema>;
