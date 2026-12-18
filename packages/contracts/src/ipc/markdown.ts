import { Type, type Static } from "@sinclair/typebox";

import type { AssetId } from "../ids.js";
import { CANCELLED, NOT_FOUND, ipcTransportErrors } from "./error-codes.js";

const closed = { additionalProperties: false } as const;

const NOT_MARKDOWN = "not_markdown" as const;
const PERMISSION_DENIED = "permission_denied" as const;
const DECODE_FAILED = "decode_failed" as const;
const TOO_LARGE = "too_large" as const;

export const notFound = { code: NOT_FOUND, retryable: false as const };
const notMarkdown = { code: NOT_MARKDOWN, retryable: false as const };
export const permissionDenied = {
  code: PERMISSION_DENIED,
  retryable: false as const,
};
export const decodeFailed = { code: DECODE_FAILED, retryable: false as const };
export const tooLarge = { code: TOO_LARGE, retryable: false as const };
const cancelled = { code: CANCELLED, retryable: false as const };

/**
 * 单段名字或 id。斜杠和反斜杠都拒绝，绝对路径进不了这些字段。
 * 不规定哈希长度。
 */
export const segmentSchema = Type.String({
  minLength: 1,
  pattern: "^[^/\\\\]+$",
});

const assetIdSchema = segmentSchema as typeof segmentSchema & {
  readonly static: AssetId;
};

const sourceSpanSchema = Type.Object(
  {
    start: Type.Number(),
    end: Type.Number(),
  },
  closed,
);

const headingLevelSchema = Type.Union([
  Type.Literal(1),
  Type.Literal(2),
  Type.Literal(3),
  Type.Literal(4),
  Type.Literal(5),
  Type.Literal(6),
]);

const displaySchema = Type.Union([
  Type.Literal("inline"),
  Type.Literal("block"),
]);

const mathBlockedSchema = Type.Union([
  Type.Literal("untrusted_command"),
  Type.Literal("too_long"),
]);

const imageRefSchema = Type.Object(
  {
    alt: Type.String(),
    destination: Type.String(),
    assetId: Type.Union([assetIdSchema, Type.Null()]),
  },
  closed,
);

const formulaCropSchema = Type.Union([
  Type.Object(
    {
      type: Type.Literal("formula_crop"),
      display: displaySchema,
      assetId: assetIdSchema,
      fragmentId: Type.String(),
    },
    closed,
  ),
  Type.Object(
    {
      type: Type.Literal("formula_crop"),
      display: displaySchema,
      kind: Type.Literal("page_link"),
      page: Type.Number(),
      fragmentId: Type.String(),
    },
    closed,
  ),
]);

const inlineSchema = Type.Recursive((Inline) =>
  Type.Union([
    Type.Object(
      {
        t: Type.Literal("text"),
        v: Type.String(),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Union([
          Type.Literal("em"),
          Type.Literal("strong"),
          Type.Literal("del"),
        ]),
        c: Type.Array(Inline),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("code"),
        v: Type.String(),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("math"),
        tex: Type.String(),
        src: sourceSpanSchema,
        blocked: Type.Optional(mathBlockedSchema),
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("link"),
        destination: Type.String(),
        c: Type.Array(Inline),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("image"),
        image: imageRefSchema,
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("br"),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("wikilink"),
        target: Type.String(),
        embed: Type.Boolean(),
        src: sourceSpanSchema,
        alias: Type.Optional(Type.String()),
        heading: Type.Optional(Type.String()),
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("footnote_ref"),
        identifier: Type.String(),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("html_blocked"),
        raw: Type.String(),
        src: sourceSpanSchema,
      },
      closed,
    ),
  ]),
);

const headingSchema = Type.Object(
  {
    id: Type.String(),
    level: headingLevelSchema,
    text: Type.String(),
    src: sourceSpanSchema,
  },
  closed,
);

const blockSchema = Type.Recursive((Block) =>
  Type.Union([
    Type.Object(
      {
        t: Type.Literal("heading"),
        level: headingLevelSchema,
        id: Type.String(),
        inline: Type.Array(inlineSchema),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("paragraph"),
        inline: Type.Array(inlineSchema),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("list"),
        ordered: Type.Boolean(),
        items: Type.Array(
          Type.Object(
            {
              blocks: Type.Array(Block),
              src: sourceSpanSchema,
              checked: Type.Optional(Type.Boolean()),
            },
            closed,
          ),
        ),
        src: sourceSpanSchema,
        start: Type.Optional(Type.Number()),
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("quote"),
        blocks: Type.Array(Block),
        src: sourceSpanSchema,
        callout: Type.Optional(Type.String()),
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("code"),
        lang: Type.Union([Type.String(), Type.Null()]),
        code: Type.String(),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("math"),
        tex: Type.String(),
        src: sourceSpanSchema,
        blocked: Type.Optional(mathBlockedSchema),
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("table"),
        align: Type.Array(
          Type.Union([
            Type.Literal("l"),
            Type.Literal("c"),
            Type.Literal("r"),
            Type.Null(),
          ]),
        ),
        head: Type.Array(Type.Array(inlineSchema)),
        rows: Type.Array(Type.Array(Type.Array(inlineSchema))),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("image"),
        image: imageRefSchema,
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("hr"),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("html_blocked"),
        raw: Type.String(),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("footnote_def"),
        identifier: Type.String(),
        blocks: Type.Array(Block),
        src: sourceSpanSchema,
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("formula_crop"),
        crop: formulaCropSchema,
        src: sourceSpanSchema,
      },
      closed,
    ),
  ]),
);

export const sourceSchema = Type.Union([
  Type.Object(
    {
      kind: Type.Literal("file"),
      fileId: segmentSchema,
    },
    closed,
  ),
  Type.Object(
    {
      kind: Type.Literal("vault"),
      vaultId: segmentSchema,
      fileId: segmentSchema,
    },
    closed,
  ),
]);

const documentWindowSchema = Type.Object(
  {
    fileId: Type.Union([segmentSchema, Type.Null()]),
    revision: segmentSchema,
    blockCount: Type.Number(),
    outline: Type.Array(headingSchema),
    from: Type.Number(),
    blocks: Type.Array(blockSchema),
  },
  closed,
);

const externalLinkSchema = Type.Object(
  {
    kind: Type.Literal("external"),
    url: Type.String(),
    raw: Type.String(),
  },
  closed,
);

const inactiveLinkSchema = Type.Object(
  {
    kind: Type.Literal("inactive"),
    raw: Type.String(),
    reason: Type.Union([
      Type.Literal("relative"),
      Type.Literal("wikilink"),
      Type.Literal("unsupported_scheme"),
      Type.Literal("anchor"),
    ]),
  },
  closed,
);

const resolvedLinkSchema = Type.Union([externalLinkSchema, inactiveLinkSchema]);

export const openFileResponse = Type.Object(
  {
    source: sourceSchema,
    doc: documentWindowSchema,
    fileName: segmentSchema,
    title: Type.String(),
    truncated: Type.Boolean(),
    links: Type.Array(resolvedLinkSchema),
  },
  closed,
);

const emptyRequest = Type.Object({}, closed);

/**
 * 对话框（没有 recentId）或最近项。
 * 不用 {} | { recentId }：那个联合在类型里会塌成空对象。
 * 拖入不走这条，请求体里没有路径。
 */
const openFileRequest = Type.Object(
  {
    recentId: Type.Optional(segmentSchema),
  },
  closed,
);

const closeRequest = Type.Object(
  {
    fileId: segmentSchema,
  },
  closed,
);

export const emptyResponse = Type.Object({}, closed);

const recentItemSchema = Type.Object(
  {
    recentId: segmentSchema,
    fileName: segmentSchema,
    folderName: segmentSchema,
    missing: Type.Boolean(),
  },
  closed,
);

const listRecentResponse = Type.Array(recentItemSchema);

const capabilitiesResponse = Type.Object(
  {
    canWrite: Type.Literal(false),
  },
  closed,
);

const fileEventSchema = Type.Object(
  {
    fileId: segmentSchema,
    change: Type.Union([
      Type.Literal("modified"),
      Type.Literal("deleted"),
      Type.Literal("renamed"),
    ]),
    revision: Type.Optional(segmentSchema),
  },
  closed,
);

const openFileErrors = [
  notFound,
  notMarkdown,
  permissionDenied,
  decodeFailed,
  tooLarge,
  cancelled,
  ...ipcTransportErrors,
] as const;

const openDroppedErrors = [
  notFound,
  notMarkdown,
  permissionDenied,
  decodeFailed,
  tooLarge,
  ...ipcTransportErrors,
] as const;

/**
 * 对话框由 main 打开，或按 recentId 再打开。请求是 {} 或 { recentId }。
 * 用户取消对话框用已有的 cancelled。
 * expose 仍为 false。打开响应含递归文档，暴露挪到后续切片。
 */
export const openMarkdownFile = {
  channel: "markdown.openFile" as const,
  kind: "command" as const,
  request: openFileRequest,
  response: openFileResponse,
  errors: openFileErrors,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

/**
 * 拖入。transport 为 dropped-file：路径只在 preload 里取。
 * 请求体为空。不收 { dropped: true }，也不收路径。没有对话框，所以没有 cancelled。
 */
export const openMarkdownDropped = {
  channel: "markdown.openFileDropped" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: openFileResponse,
  errors: openDroppedErrors,
  idempotent: false as const,
  expose: false as const,
  transport: "dropped-file" as const,
};

/** 关闭已打开的文件并停止监视。成功体为空对象。未知 id 用 not_found。 */
export const closeMarkdown = {
  channel: "markdown.close" as const,
  kind: "command" as const,
  request: closeRequest,
  response: emptyResponse,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

/** 最近项只有文件名、所在文件夹名、recentId 和 missing。不返回绝对路径。 */
export const listMarkdownRecent = {
  channel: "markdown.listRecent" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: listRecentResponse,
  errors: ipcTransportErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

/** v2 恒为 canWrite: false。本描述符不注册写入。 */
export const getMarkdownCapabilities = {
  channel: "markdown.getCapabilities" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: capabilitiesResponse,
  errors: ipcTransportErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

/** 去抖后的文件事件。载荷是 MdFileEvent，不含绝对路径。 */
export const onMarkdownFileEvent = {
  channel: "markdown.onFileEvent" as const,
  kind: "event" as const,
  payload: fileEventSchema,
  errors: [] as const,
  expose: false as const,
  transport: "invoke" as const,
};

export type MarkdownOpenFileResult = Static<typeof openFileResponse>;
