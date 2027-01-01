import { Type, type Static } from "@sinclair/typebox";

const closed = { additionalProperties: false } as const;

const nonEmpty = Type.String({ minLength: 1 });

/** M4 对话类三格式。OCR 等其他格式不在此列。 */
export const chatApiFormatSchema = Type.Union([
  Type.Literal("openai-chat"),
  Type.Literal("anthropic-messages"),
  Type.Literal("gemini-generate-content"),
]);

export const aiServiceCapabilitySchema = Type.Union([
  Type.Literal("multimodal"),
  Type.Literal("translation"),
  Type.Literal("term-extraction"),
  Type.Literal("qa"),
]);

export const modelCapabilitiesSchema = Type.Object(
  {
    chat: Type.Boolean(),
    vision: Type.Boolean(),
    ocr: Type.Boolean(),
    scoring: Type.Boolean(),
    streaming: Type.Boolean(),
  },
  closed,
);

/** 注册表记录。不含密钥。 */
export const providerRegistryRecordSchema = Type.Object(
  {
    vendorId: nonEmpty,
    format: chatApiFormatSchema,
    baseUrl: nonEmpty,
    allowedHosts: Type.Array(nonEmpty, { minItems: 1 }),
    modelId: nonEmpty,
    capabilities: modelCapabilitiesSchema,
    credentialSlot: nonEmpty,
  },
  closed,
);

export const aiServiceBindingSchema = Type.Object(
  {
    capability: aiServiceCapabilitySchema,
    vendorId: nonEmpty,
    format: chatApiFormatSchema,
    baseUrl: nonEmpty,
    modelId: nonEmpty,
    allowedHosts: Type.Array(nonEmpty, { minItems: 1 }),
  },
  closed,
);

export const aiServiceStatusSchema = Type.Object(
  {
    multimodal: Type.Union([
      Type.Literal("configured"),
      Type.Literal("unconfigured"),
    ]),
    translation: Type.Union([
      Type.Literal("configured"),
      Type.Literal("unconfigured"),
    ]),
    termExtraction: Type.Optional(
      Type.Union([Type.Literal("configured"), Type.Literal("unconfigured")]),
    ),
    qa: Type.Optional(
      Type.Union([Type.Literal("configured"), Type.Literal("unconfigured")]),
    ),
  },
  closed,
);

export type ChatApiFormat = Static<typeof chatApiFormatSchema>;
export type AiServiceCapability = Static<typeof aiServiceCapabilitySchema>;
export type ProviderRegistryRecord = Static<
  typeof providerRegistryRecordSchema
>;
export type AiServiceBinding = Static<typeof aiServiceBindingSchema>;
export type AiServiceStatus = Static<typeof aiServiceStatusSchema>;
