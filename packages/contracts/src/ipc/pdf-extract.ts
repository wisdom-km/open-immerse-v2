import { Type, type Static } from "@sinclair/typebox";

import type { LibraryEntryId } from "../library.js";
import { libraryEntryIdSchema } from "../library.js";
import { normalizedBBoxSchema, textLayerGlyphSchema } from "../route.js";
import type { IpcCommandResult } from "./descriptor.js";
import {
  NOT_FOUND,
  REJECTED,
  UNKNOWN_REQUEST,
  ipcTransportErrors,
} from "./error-codes.js";

const closed = { additionalProperties: false } as const;

/** 断言不改运行时校验。static 让推导类型带上 LibraryEntryId。 */
const documentIdSchema = libraryEntryIdSchema as typeof libraryEntryIdSchema & {
  readonly static: LibraryEntryId;
};

const requestIdSchema = Type.String({ minLength: 1 });

const pageSchema = Type.Integer({
  minimum: 1,
  maximum: Number.MAX_SAFE_INTEGER,
});

/** 非空，且不含斜杠。不是路径，也不规定哈希。 */
const assetIdSchema = Type.String({
  minLength: 1,
  pattern: "^[^/\\\\]+$",
});

const notFound = { code: NOT_FOUND, retryable: false as const };
const rejected = { code: REJECTED, retryable: false as const };
const unknownRequest = { code: UNKNOWN_REQUEST, retryable: false as const };

/**
 * 与 renderer `pdf-extract` 的 span 同形。bbox 为 0–1、左上原点。
 * 本对象不跑 PDF.js。
 */
export const pdfExtractTextSpanSchema = Type.Object(
  {
    text: Type.String(),
    bbox: normalizedBBoxSchema,
    orderIndex: Type.Integer({ minimum: 0 }),
    lineIndex: Type.Integer({ minimum: 0 }),
    fontName: Type.String(),
    fontHeight: Type.Number(),
    dir: Type.String(),
    hasEOL: Type.Boolean(),
  },
  closed,
);

export const pdfExtractFailureCodeSchema = Type.Union([
  Type.Literal("invalid_options"),
  Type.Literal("invalid_page"),
  Type.Literal("canvas_unavailable"),
  Type.Literal("render_failed"),
  Type.Literal("encode_failed"),
  Type.Literal("text_extract_failed"),
  Type.Literal("not_found"),
  Type.Literal("cancelled"),
]);

const extractPagePayload = Type.Object(
  {
    requestId: requestIdSchema,
    documentId: documentIdSchema,
    page: pageSchema,
  },
  closed,
);

/**
 * 成功提交只带页图 assetId。原始字节、data URL 与路径都不进 IPC。
 * textLayer 与 glyphs 供后续 bbox-align；spans 保留 #292 的阅读顺序字段。
 */
const submitPageSuccess = Type.Object(
  {
    requestId: requestIdSchema,
    documentId: documentIdSchema,
    page: pageSchema,
    pageCount: pageSchema,
    ok: Type.Literal(true),
    assetId: assetIdSchema,
    mimeType: Type.Union([
      Type.Literal("image/png"),
      Type.Literal("image/jpeg"),
    ]),
    textLayer: Type.Union([
      Type.Literal("trusted"),
      Type.Literal("untrusted"),
      Type.Literal("none"),
    ]),
    glyphs: Type.Array(textLayerGlyphSchema),
    spans: Type.Array(pdfExtractTextSpanSchema),
  },
  closed,
);

const submitPageFailure = Type.Object(
  {
    requestId: requestIdSchema,
    documentId: documentIdSchema,
    page: pageSchema,
    pageCount: Type.Union([pageSchema, Type.Null()]),
    ok: Type.Literal(false),
    code: pdfExtractFailureCodeSchema,
    retryable: Type.Boolean(),
  },
  closed,
);

const submitPageRequest = Type.Union([submitPageSuccess, submitPageFailure]);

const submitPageResponse = Type.Object(
  {
    requestId: requestIdSchema,
  },
  closed,
);

/**
 * main → renderer：请求提取指定文档第 N 页。
 * 应用内部提取宿主使用的生成通道，不是用户入口。
 * 页图由 renderer 登记后再用 assetId 回报。
 */
export const onExtractPage = {
  channel: "pdfExtract.onExtractPage" as const,
  kind: "event" as const,
  payload: extractPagePayload,
  errors: [] as const,
  expose: true as const,
  transport: "invoke" as const,
};

/**
 * renderer → main：提交第 N 页提取结果或失败上报。
 * 应用内部提取宿主使用的生成通道，不是用户入口。
 * 成功体只有 assetId 与普通数据。同一 requestId 再交一次视为幂等。
 */
export const submitPageExtract = {
  channel: "pdfExtract.submitPageExtract" as const,
  kind: "command" as const,
  request: submitPageRequest,
  response: submitPageResponse,
  errors: [notFound, rejected, unknownRequest, ...ipcTransportErrors] as const,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const pdfExtractIpc = [onExtractPage, submitPageExtract] as const;

type PdfExtractCommand = Extract<
  (typeof pdfExtractIpc)[number],
  { readonly kind: "command" }
>;

type PdfExtractOperation<Channel extends string> =
  Channel extends `pdfExtract.${infer Name}`
    ? Name extends `${string}.${string}`
      ? never
      : Name
    : never;

export type PdfExtractCommands = {
  [Command in PdfExtractCommand as PdfExtractOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type PdfExtractChannel = (typeof pdfExtractIpc)[number]["channel"];

export type PdfExtractPageRequest = Static<typeof extractPagePayload>;
export type PdfExtractSubmitRequest = Static<typeof submitPageRequest>;
export type PdfExtractSubmitResponse = Static<typeof submitPageResponse>;
export type PdfExtractTextSpan = Static<typeof pdfExtractTextSpanSchema>;
export type PdfExtractFailureCode = Static<typeof pdfExtractFailureCodeSchema>;
