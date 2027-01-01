import { Type, type Static } from "@sinclair/typebox";

import { citationSchema, contentAnchorSchema } from "./citation.js";
import type {
  AssetId,
  BlockId,
  DocumentId,
  JobId,
  QaMessageId,
  QaSessionId,
} from "./ids.js";
import { libraryEntryIdSchema, libraryTimestampSchema } from "./library.js";

const closed = { additionalProperties: false } as const;

const documentIdSchema = libraryEntryIdSchema as typeof libraryEntryIdSchema & {
  readonly static: DocumentId;
};

const sessionIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: QaSessionId };

const messageIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: QaMessageId };

const jobIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: JobId };

const assetIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: AssetId };

const blockIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: BlockId };

export const qaMessageRoleSchema = Type.Union([
  Type.Literal("user"),
  Type.Literal("assistant"),
]);

/** 问答回合终态。流式开始后取消或失败也要能播报（AC-14、AC-47）。 */
export const qaTurnStatusSchema = Type.Union([
  Type.Literal("streaming"),
  Type.Literal("completed"),
  Type.Literal("cancelled"),
  Type.Literal("failed"),
]);

export const qaTurnErrorSchema = Type.Object(
  {
    code: Type.String({ minLength: 1 }),
  },
  closed,
);

export const qaSessionSchema = Type.Object(
  {
    id: sessionIdSchema,
    documentId: documentIdSchema,
    createdAt: libraryTimestampSchema,
    updatedAt: libraryTimestampSchema,
  },
  closed,
);

/** 问答消息。助手消息带 Citation[]（AC-15、§4.4）。 */
export const qaMessageSchema = Type.Object(
  {
    id: messageIdSchema,
    sessionId: sessionIdSchema,
    role: qaMessageRoleSchema,
    markdown: Type.String(),
    citations: Type.Array(citationSchema),
    status: qaTurnStatusSchema,
    error: Type.Optional(qaTurnErrorSchema),
    createdAt: libraryTimestampSchema,
  },
  closed,
);

const qaCropRefSchema = Type.Object(
  {
    assetId: assetIdSchema,
    page: Type.Integer({ minimum: 1 }),
    blockId: Type.Union([blockIdSchema, Type.Null()]),
  },
  closed,
);

/**
 * 问答上下文（AC-62）。纯文本模型只有 text；多模态另带区域裁图 assetId。
 * 不传原 PDF 字节。
 */
export const qaContextSchema = Type.Union([
  Type.Object(
    {
      kind: Type.Literal("text"),
      text: Type.String(),
      captions: Type.Array(Type.String()),
    },
    closed,
  ),
  Type.Object(
    {
      kind: Type.Literal("text_and_crops"),
      text: Type.String(),
      captions: Type.Array(Type.String()),
      crops: Type.Array(qaCropRefSchema),
    },
    closed,
  ),
]);

/**
 * 流式快照：已闭合块的 Markdown 与未闭合尾部（AC-47、ARCH §4.5.4）。
 * UI 把 unclosedTail 按原文显示；闭合后进入 closedBlocks。
 */
export const qaStreamSnapshotSchema = Type.Object(
  {
    sessionId: sessionIdSchema,
    messageId: messageIdSchema,
    closedBlocks: Type.Array(Type.String()),
    unclosedTail: Type.String(),
    citations: Type.Array(citationSchema),
    status: qaTurnStatusSchema,
    error: Type.Optional(qaTurnErrorSchema),
    done: Type.Boolean(),
  },
  closed,
);

export const qaListSessionsRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
  },
  closed,
);

export const qaGetSessionRequestSchema = Type.Object(
  {
    sessionId: sessionIdSchema,
  },
  closed,
);

export const qaGetSessionResponseSchema = Type.Object(
  {
    session: qaSessionSchema,
    messages: Type.Array(qaMessageSchema),
  },
  closed,
);

export const qaAskRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
    sessionId: Type.Optional(sessionIdSchema),
    question: Type.String({ minLength: 1 }),
    quote: Type.Optional(contentAnchorSchema),
    context: qaContextSchema,
  },
  closed,
);

export const qaAskResponseSchema = Type.Object(
  {
    jobId: jobIdSchema,
    sessionId: sessionIdSchema,
    messageId: messageIdSchema,
  },
  closed,
);

export const qaCancelRequestSchema = Type.Object(
  {
    jobId: jobIdSchema,
  },
  closed,
);

export const qaCancelResponseSchema = Type.Object(
  {
    jobId: jobIdSchema,
  },
  closed,
);

export const qaGetSnapshotRequestSchema = Type.Object(
  {
    sessionId: sessionIdSchema,
    messageId: messageIdSchema,
  },
  closed,
);

export type QaMessageRole = Static<typeof qaMessageRoleSchema>;
export type QaTurnStatus = Static<typeof qaTurnStatusSchema>;
export type QaTurnError = Static<typeof qaTurnErrorSchema>;
export type QaSession = Static<typeof qaSessionSchema>;
export type QaMessage = Static<typeof qaMessageSchema>;
export type QaContext = Static<typeof qaContextSchema>;
export type QaStreamSnapshot = Static<typeof qaStreamSnapshotSchema>;
export type QaAskRequest = Static<typeof qaAskRequestSchema>;
export type QaAskResponse = Static<typeof qaAskResponseSchema>;
