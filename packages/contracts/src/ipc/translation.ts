import { Type, type Static } from "@sinclair/typebox";

import type { JobId } from "../ids.js";
import type { LibraryEntryId } from "../library.js";
import { libraryEntryIdSchema } from "../library.js";
import {
  translationBlockChangedSchema,
  translationBlockViewSchema,
} from "../translation.js";
import type { IpcCommandResult } from "./descriptor.js";
import {
  ALREADY_RETRANSLATING,
  BLOCK_NOT_TRANSLATABLE,
  BUDGET_CAP_UNSET,
  BUDGET_EXHAUSTED,
  CANCELLED,
  CONSENT_REQUIRED,
  EGRESS_REFUSED,
  NOT_FOUND,
  PROVIDER_NOT_CONFIGURED,
  REJECTED,
  REVISION_STALE,
  ipcTransportErrors,
} from "./error-codes.js";

const closed = { additionalProperties: false } as const;

const documentIdSchema = libraryEntryIdSchema as typeof libraryEntryIdSchema & {
  readonly static: LibraryEntryId;
};

const jobIdSchema = Type.String() as ReturnType<typeof Type.String> & {
  readonly static: JobId;
};

const revisionIdSchema = Type.String({ minLength: 1 });
const blockIdSchema = Type.String({ minLength: 1 });

const notFound = { code: NOT_FOUND, retryable: false as const };
const providerNotConfigured = {
  code: PROVIDER_NOT_CONFIGURED,
  retryable: false as const,
};
const budgetExhausted = {
  code: BUDGET_EXHAUSTED,
  retryable: false as const,
};
const budgetCapUnset = {
  code: BUDGET_CAP_UNSET,
  retryable: false as const,
};
const revisionStale = {
  code: REVISION_STALE,
  retryable: false as const,
  detail: Type.Object({ currentRevisionId: revisionIdSchema }, closed),
};
const consentRequired = {
  code: CONSENT_REQUIRED,
  retryable: false as const,
};
const egressRefused = {
  code: EGRESS_REFUSED,
  retryable: false as const,
};
const blockNotTranslatable = {
  code: BLOCK_NOT_TRANSLATABLE,
  retryable: false as const,
};
const alreadyRetranslating = {
  code: ALREADY_RETRANSLATING,
  retryable: false as const,
  detail: Type.Object({ version: Type.Integer({ minimum: 1 }) }, closed),
};
const cancelled = { code: CANCELLED, retryable: false as const };
const rejected = { code: REJECTED, retryable: false as const };

const startDocumentRequest = Type.Object(
  {
    documentId: documentIdSchema,
  },
  closed,
);

const startDocumentResponse = Type.Object(
  {
    jobId: jobIdSchema,
    reusedBlocks: Type.Integer({ minimum: 0 }),
    queuedBlocks: Type.Integer({ minimum: 0 }),
  },
  closed,
);

const cancelDocumentRequest = Type.Object(
  {
    jobId: jobIdSchema,
  },
  closed,
);

const cancelDocumentResponse = Type.Object(
  {
    jobId: jobIdSchema,
  },
  closed,
);

/**
 * getBlocks 与 retranslateBlock 的 revisionId 可省略。
 * 省略时由主进程按当前采用页解析。
 * 传入时仍须 minLength 1；与当前采用页不一致时返回 revision_stale。
 */
const getBlocksRequest = Type.Object(
  {
    documentId: documentIdSchema,
    revisionId: Type.Optional(revisionIdSchema),
    sourceBlockIds: Type.Optional(Type.Array(blockIdSchema)),
  },
  closed,
);

const retranslateBlockRequest = Type.Object(
  {
    documentId: documentIdSchema,
    revisionId: Type.Optional(revisionIdSchema),
    sourceBlockId: blockIdSchema,
  },
  closed,
);

const retranslateBlockResponse = Type.Object(
  {
    version: Type.Integer({ minimum: 1 }),
  },
  closed,
);

const progressPayloadSchema = Type.Object(
  {
    jobId: jobIdSchema,
    documentId: documentIdSchema,
    step: Type.Union([Type.Literal("recognize"), Type.Literal("translate")]),
    done: Type.Integer({ minimum: 0 }),
    total: Type.Integer({ minimum: 0 }),
    unit: Type.Union([Type.Literal("pages"), Type.Literal("blocks")]),
  },
  closed,
);

/**
 * 用户切到「对照」或「译文」后按需启动。打开 PDF 停在「原文」时不调用。
 */
export const startDocument = {
  channel: "translation.startDocument" as const,
  kind: "command" as const,
  request: startDocumentRequest,
  response: startDocumentResponse,
  errors: [
    notFound,
    providerNotConfigured,
    budgetExhausted,
    budgetCapUnset,
    consentRequired,
    egressRefused,
    revisionStale,
    ...ipcTransportErrors,
  ] as const,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const cancelDocument = {
  channel: "translation.cancelDocument" as const,
  kind: "command" as const,
  request: cancelDocumentRequest,
  response: cancelDocumentResponse,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const getBlocks = {
  channel: "translation.getBlocks" as const,
  kind: "command" as const,
  request: getBlocksRequest,
  response: Type.Array(translationBlockViewSchema),
  errors: [notFound, revisionStale, rejected, ...ipcTransportErrors] as const,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const retranslateBlock = {
  channel: "translation.retranslateBlock" as const,
  kind: "command" as const,
  request: retranslateBlockRequest,
  response: retranslateBlockResponse,
  errors: [
    notFound,
    providerNotConfigured,
    budgetExhausted,
    budgetCapUnset,
    consentRequired,
    egressRefused,
    revisionStale,
    blockNotTranslatable,
    alreadyRetranslating,
    cancelled,
    rejected,
    ...ipcTransportErrors,
  ] as const,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const onBlockChanged = {
  channel: "translation.onBlockChanged" as const,
  kind: "event" as const,
  payload: translationBlockChangedSchema,
  errors: [] as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const onProgress = {
  channel: "translation.onProgress" as const,
  kind: "event" as const,
  payload: progressPayloadSchema,
  errors: [] as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const translationIpc = [
  startDocument,
  cancelDocument,
  getBlocks,
  retranslateBlock,
  onBlockChanged,
  onProgress,
] as const;

type TranslationCommand = Extract<
  (typeof translationIpc)[number],
  { readonly kind: "command" }
>;

type TranslationOperation<Channel extends string> =
  Channel extends `translation.${infer Name}`
    ? Name extends `${string}.${string}`
      ? never
      : Name
    : never;

export type TranslationCommands = {
  [Command in TranslationCommand as TranslationOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type TranslationChannel = (typeof translationIpc)[number]["channel"];

export type TranslationStartDocumentRequest = Static<
  typeof startDocumentRequest
>;
export type TranslationStartDocumentResponse = Static<
  typeof startDocumentResponse
>;
export type TranslationGetBlocksRequest = Static<typeof getBlocksRequest>;
export type TranslationRetranslateBlockRequest = Static<
  typeof retranslateBlockRequest
>;
