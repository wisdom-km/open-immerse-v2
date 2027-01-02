import { Type, type Static } from "@sinclair/typebox";

import type { BlockId, CitationId, DocumentId, PageRevisionId } from "./ids.js";
import { libraryEntryIdSchema } from "./library.js";
import { normalizedBBoxSchema } from "./route.js";

const closed = { additionalProperties: false } as const;

const documentIdSchema = libraryEntryIdSchema as typeof libraryEntryIdSchema & {
  readonly static: DocumentId;
};

const revisionIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: PageRevisionId };

const blockIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: BlockId };

const citationIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: CitationId };

const pageSchema = Type.Integer({ minimum: 1 });

const nullableString = Type.Union([Type.String(), Type.Null()]);

/** 引文摘录与前后文，供重锚定比对。运行时仍是普通字符串。 */
export const quoteLocatorSchema = Type.Object(
  {
    exact: Type.String({ minLength: 1 }),
    prefix: Type.Optional(Type.String()),
    suffix: Type.Optional(Type.String()),
  },
  closed,
);

/**
 * 笔记、问答、语音共用的内容锚点（ARCH §4.1、§4.4、草案 02 §9）。
 * 绑定文献、采用版本、页与块；块可缺，缺时仍保留页与引文。
 */
export const contentAnchorSchema = Type.Object(
  {
    documentId: documentIdSchema,
    revisionId: revisionIdSchema,
    page: pageSchema,
    blockId: Type.Union([blockIdSchema, Type.Null()]),
    quote: quoteLocatorSchema,
    bbox: Type.Union([normalizedBBoxSchema, Type.Null()]),
    sourceTextHash: nullableString,
  },
  closed,
);

const bibliographicFields = {
  title: Type.String(),
  authors: Type.Array(Type.String()),
  year: Type.Union([Type.Integer(), Type.Null()]),
  doi: nullableString,
  arxivId: nullableString,
  arxivVersion: nullableString,
} as const;

/**
 * 文献引用元数据。写作预留的 `library.getBibliographicRecords` 返回此形状。
 * 版本来自 formula-source 的识别结果；未知时字段为 null。
 */
export const bibliographicRecordSchema = Type.Object(
  {
    documentId: documentIdSchema,
    ...bibliographicFields,
  },
  closed,
);

const locatedCitationSchema = Type.Object(
  {
    id: citationIdSchema,
    status: Type.Literal("located"),
    documentId: documentIdSchema,
    revisionId: revisionIdSchema,
    page: pageSchema,
    blockId: blockIdSchema,
    excerpt: Type.String(),
    ...bibliographicFields,
  },
  closed,
);

/**
 * 无法定位到具体论文版本的页与块。不得带 page / blockId 冒充已核对（AC-15）。
 */
const unverifiedCitationSchema = Type.Object(
  {
    id: citationIdSchema,
    status: Type.Literal("unverified"),
    excerpt: Type.String(),
    documentId: Type.Union([documentIdSchema, Type.Null()]),
    ...bibliographicFields,
  },
  closed,
);

export const citationSchema = Type.Union([
  locatedCitationSchema,
  unverifiedCitationSchema,
]);

export type QuoteLocator = Static<typeof quoteLocatorSchema>;
export type ContentAnchor = Static<typeof contentAnchorSchema>;
export type BibliographicRecord = Static<typeof bibliographicRecordSchema>;
export type Citation = Static<typeof citationSchema>;
export type LocatedCitation = Static<typeof locatedCitationSchema>;
export type UnverifiedCitation = Static<typeof unverifiedCitationSchema>;
