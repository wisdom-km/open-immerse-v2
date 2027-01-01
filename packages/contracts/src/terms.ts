import { Type, type Static } from "@sinclair/typebox";

import type { JobId } from "./ids.js";
import { libraryEntryIdSchema } from "./library.js";

const closed = { additionalProperties: false } as const;

const nonEmpty = Type.String({ minLength: 1 });

const documentIdSchema = libraryEntryIdSchema;

const jobIdSchema = Type.String() as ReturnType<typeof Type.String> & {
  readonly static: JobId;
};

const moneyOrUnknownSchema = Type.Union([
  Type.Number(),
  Type.Literal("unknown"),
]);

const moneyOrNullSchema = Type.Union([Type.Number(), Type.Null()]);

/** ARCH §7.11：原文术语、译名、可选备注。 */
export const glossaryEntrySchema = Type.Object(
  {
    source: nonEmpty,
    target: nonEmpty,
    note: Type.Optional(Type.String()),
  },
  closed,
);

export const glossaryDeleteRequestSchema = Type.Object(
  { source: nonEmpty },
  closed,
);

export const glossaryDeleteResponseSchema = Type.Object(
  { source: nonEmpty },
  closed,
);

/**
 * 加入跨论文术语表：同名 source_key 不覆盖，返回已有译名。
 * 修改译名走 terms.updateGlossaryEntry。
 */
export const glossaryAddResultSchema = Type.Union([
  Type.Object(
    {
      kind: Type.Literal("added"),
      entry: glossaryEntrySchema,
    },
    closed,
  ),
  Type.Object(
    {
      kind: Type.Literal("conflict"),
      existingTarget: nonEmpty,
    },
    closed,
  ),
]);

export const termDomainSchema = Type.Object(
  {
    id: nonEmpty,
    name: nonEmpty,
    source: Type.Union([Type.Literal("llm"), Type.Literal("user")]),
  },
  closed,
);

export const docTermSchema = Type.Object(
  {
    termId: nonEmpty,
    surface: nonEmpty,
    variants: Type.Array(Type.String()),
    translation: Type.Union([Type.String(), Type.Null()]),
    keepOriginal: Type.Boolean(),
    firstOccurrence: Type.Object(
      {
        page: Type.Integer({ minimum: 1 }),
        blockId: nonEmpty,
        sourceBlockId: nonEmpty,
      },
      closed,
    ),
    occurrences: Type.Integer({ minimum: 1 }),
    definition: Type.Optional(
      Type.Object(
        {
          page: Type.Integer({ minimum: 1 }),
          blockId: nonEmpty,
          text: nonEmpty,
        },
        closed,
      ),
    ),
    inGlossary: Type.Boolean(),
    domain: Type.Union([termDomainSchema, Type.Null()]),
  },
  closed,
);

const savedTermsSchema = Type.Array(docTermSchema);

/** DESIGN §4.8.8：C29 / C30 用的 core 估算。金额未知时不写成 0。 */
export const termExtractionQuoteSchema = Type.Object(
  {
    vendorId: nonEmpty,
    model: nonEmpty,
    sends: Type.Literal("text_layer_only"),
    estRequests: Type.Integer({ minimum: 0 }),
    estTokens: Type.Integer({ minimum: 0 }),
    estCost: moneyOrUnknownSchema,
    perPaperCap: moneyOrNullSchema,
    monthRemaining: moneyOrNullSchema,
    wouldExceed: Type.Union([
      Type.Null(),
      Type.Literal("per_paper"),
      Type.Literal("monthly"),
    ]),
  },
  closed,
);

const termsFailureKindSchema = Type.Union([
  Type.Literal("network"),
  Type.Literal("model_error"),
  Type.Literal("budget_exhausted"),
]);

/**
 * DESIGN §4.8.8。规则在 core：是否询问、是否超预算、失败原因都由本状态返回。
 * extracting 带 jobId，取消走 jobs.cancel（ARCH §2.4）。
 * 未配置、未抽取、取消、无文字层等态仍携带已保存术语，供侧栏照常列出。
 * idle：已配置且已同意（含长期同意），等待用户主动抽取，不弹确认框。
 */
export const termsStateSchema = Type.Union([
  Type.Object(
    { status: Type.Literal("not_configured"), terms: savedTermsSchema },
    closed,
  ),
  Type.Object(
    {
      status: Type.Literal("needs_consent"),
      quote: termExtractionQuoteSchema,
      terms: savedTermsSchema,
    },
    closed,
  ),
  Type.Object(
    {
      status: Type.Literal("blocked_budget"),
      quote: termExtractionQuoteSchema,
      terms: savedTermsSchema,
    },
    closed,
  ),
  Type.Object(
    { status: Type.Literal("declined"), terms: savedTermsSchema },
    closed,
  ),
  Type.Object(
    { status: Type.Literal("idle"), terms: savedTermsSchema },
    closed,
  ),
  Type.Object(
    {
      status: Type.Literal("extracting"),
      jobId: jobIdSchema,
      pagesDone: Type.Integer({ minimum: 0 }),
      pagesTotal: Type.Integer({ minimum: 0 }),
      spent: moneyOrUnknownSchema,
      terms: savedTermsSchema,
    },
    closed,
  ),
  Type.Object(
    {
      status: Type.Literal("ready"),
      terms: savedTermsSchema,
      extractorVersion: nonEmpty,
    },
    closed,
  ),
  Type.Object(
    { status: Type.Literal("no_text_layer"), terms: savedTermsSchema },
    closed,
  ),
  Type.Object(
    {
      status: Type.Literal("failed"),
      failureKind: termsFailureKindSchema,
      terms: savedTermsSchema,
    },
    closed,
  ),
]);

export const termsDocumentRequestSchema = Type.Object(
  { documentId: documentIdSchema },
  closed,
);

export const termsExtractionConsentRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
    decision: Type.Union([
      Type.Literal("cancel"),
      Type.Literal("once"),
      Type.Literal("always_vendor"),
    ]),
  },
  closed,
);

export const termsRetryResponseSchema = Type.Object(
  { jobId: jobIdSchema },
  closed,
);

export const termsCancelExtractionRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
    jobId: jobIdSchema,
  },
  closed,
);

export const termsChangedPayloadSchema = Type.Object(
  {
    documentId: documentIdSchema,
    state: termsStateSchema,
  },
  closed,
);

export const glossaryListRequestSchema = Type.Object(
  { documentId: documentIdSchema },
  closed,
);

export const glossaryListResponseSchema = Type.Array(glossaryEntrySchema);

export type GlossaryEntry = Static<typeof glossaryEntrySchema>;
export type GlossaryAddResult = Static<typeof glossaryAddResultSchema>;
export type GlossaryDeleteRequest = Static<typeof glossaryDeleteRequestSchema>;
export type GlossaryDeleteResponse = Static<
  typeof glossaryDeleteResponseSchema
>;
export type TermDomain = Static<typeof termDomainSchema>;
export type DocTerm = Static<typeof docTermSchema>;
export type TermExtractionQuote = Static<typeof termExtractionQuoteSchema>;
export type TermsState = Static<typeof termsStateSchema>;
export type TermsDocumentRequest = Static<typeof termsDocumentRequestSchema>;
export type TermsExtractionConsentRequest = Static<
  typeof termsExtractionConsentRequestSchema
>;
export type TermsRetryResponse = Static<typeof termsRetryResponseSchema>;
export type TermsCancelExtractionRequest = Static<
  typeof termsCancelExtractionRequestSchema
>;
export type TermsChangedPayload = Static<typeof termsChangedPayloadSchema>;
