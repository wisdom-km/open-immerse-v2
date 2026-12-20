import { Type, type Static } from "@sinclair/typebox";

import type { AssetId, BlockId, DocumentId, PageRevisionId } from "./ids.js";
import type { MdDocument } from "./markdown.js";

const closed = { additionalProperties: false } as const;

export const translationFailureKindSchema = Type.Union([
  Type.Literal("check_failed"),
  Type.Literal("network"),
  Type.Literal("model_error"),
  Type.Null(),
]);

export const translationBlockKindSchema = Type.Union([
  Type.Literal("paragraph"),
  Type.Literal("heading"),
  Type.Literal("caption"),
  Type.Literal("footnote"),
  Type.Literal("list_item"),
  Type.Literal("quote"),
]);

export const translationBlockStatusSchema = Type.Union([
  Type.Literal("success"),
  Type.Literal("failed"),
  Type.Literal("retranslating"),
]);

export const formulaCropRefSchema = Type.Union([
  Type.Object(
    {
      fragmentId: Type.String(),
      at: Type.Number(),
      display: Type.Union([Type.Literal("inline"), Type.Literal("block")]),
      kind: Type.Literal("crop"),
      assetId: Type.String(),
    },
    closed,
  ),
  Type.Object(
    {
      fragmentId: Type.String(),
      at: Type.Number(),
      display: Type.Union([Type.Literal("inline"), Type.Literal("block")]),
      kind: Type.Literal("page_link"),
      page: Type.Integer({ minimum: 1 }),
    },
    closed,
  ),
]);

export const storedTranslationBlockSchema = Type.Object(
  {
    documentId: Type.String(),
    revisionId: Type.String(),
    sourceBlockId: Type.String(),
    blockKind: translationBlockKindSchema,
    version: Type.Integer({ minimum: 1 }),
    status: translationBlockStatusSchema,
    failureKind: translationFailureKindSchema,
    markdown: Type.Union([Type.String(), Type.Null()]),
    crops: Type.Array(formulaCropRefSchema),
    formatVersion: Type.Literal("oi-md/1"),
    model: Type.Object(
      {
        providerId: Type.String(),
        modelId: Type.String(),
      },
      closed,
    ),
    targetLang: Type.Literal("zh-CN"),
    cacheKey: Type.String(),
    formulaDigest: Type.String(),
    check: Type.Object(
      {
        result: Type.Union([
          Type.Literal("passed"),
          Type.Literal("failed"),
          Type.Literal("not_run"),
        ]),
        codes: Type.Array(Type.String()),
      },
      closed,
    ),
    updatedAt: Type.String(),
  },
  closed,
);

export const translationBlockChangedSchema = Type.Object(
  {
    documentId: Type.String(),
    revisionId: Type.String(),
    sourceBlockId: Type.String(),
    status: translationBlockStatusSchema,
    version: Type.Integer({ minimum: 1 }),
    failureKind: translationFailureKindSchema,
  },
  closed,
);

export const translationDisplaySchema = Type.Union([
  Type.Literal("current"),
  Type.Literal("retranslating"),
  Type.Literal("previous_with_failure"),
  Type.Literal("never_succeeded"),
  Type.Literal("pending"),
]);

export const formulaMarkSchema = Type.Union([
  Type.Literal("verified"),
  Type.Literal("source_checked"),
  Type.Literal("format_checked"),
]);

/**
 * getBlocks 返回的译文 MdDocument 顶层形状。
 * 块内 AST 由 markdown 切片解析，这里只锁顶层字段，不在契约包复制整棵 AST schema。
 */
export const translationMdDocumentSchema = Type.Object(
  {
    fileId: Type.Union([Type.String(), Type.Null()]),
    title: Type.String(),
    revision: Type.String(),
    blocks: Type.Array(Type.Unknown()),
    headings: Type.Array(Type.Unknown()),
    links: Type.Array(Type.Unknown()),
    truncated: Type.Boolean(),
  },
  closed,
);

export const translationBlockViewSchema = Type.Object(
  {
    display: translationDisplaySchema,
    shown: Type.Union([storedTranslationBlockSchema, Type.Null()]),
    latest: storedTranslationBlockSchema,
    doc: Type.Union([translationMdDocumentSchema, Type.Null()]),
    formulaMarks: Type.Array(
      Type.Object(
        {
          fragmentId: Type.String(),
          mark: formulaMarkSchema,
        },
        closed,
      ),
    ),
  },
  closed,
);

export type StoredTranslationBlock = Readonly<{
  documentId: DocumentId;
  revisionId: PageRevisionId;
  sourceBlockId: BlockId;
  blockKind:
    | "paragraph"
    | "heading"
    | "caption"
    | "footnote"
    | "list_item"
    | "quote";
  version: number;
  status: "success" | "failed" | "retranslating";
  failureKind: "check_failed" | "network" | "model_error" | null;
  markdown: string | null;
  crops: readonly FormulaCropRef[];
  formatVersion: "oi-md/1";
  model: Readonly<{ providerId: string; modelId: string }>;
  targetLang: "zh-CN";
  cacheKey: string;
  formulaDigest: string;
  check: Readonly<{
    result: "passed" | "failed" | "not_run";
    codes: readonly string[];
  }>;
  updatedAt: string;
}>;

export type FormulaCropRef =
  | Readonly<{
      fragmentId: string;
      at: number;
      display: "inline" | "block";
      kind: "crop";
      assetId: AssetId;
    }>
  | Readonly<{
      fragmentId: string;
      at: number;
      display: "inline" | "block";
      kind: "page_link";
      page: number;
    }>;

export type TranslationBlockChanged = Readonly<{
  documentId: DocumentId;
  revisionId: PageRevisionId;
  sourceBlockId: BlockId;
  status: StoredTranslationBlock["status"];
  version: number;
  failureKind: StoredTranslationBlock["failureKind"];
}>;

export type TranslationDisplay = Static<typeof translationDisplaySchema>;
export type FormulaMark = Static<typeof formulaMarkSchema>;

export type TranslationBlockView = Readonly<{
  display: TranslationDisplay;
  shown: StoredTranslationBlock | null;
  latest: StoredTranslationBlock;
  doc: MdDocument | null;
  formulaMarks: readonly Readonly<{
    fragmentId: string;
    mark: FormulaMark;
  }>[];
}>;
