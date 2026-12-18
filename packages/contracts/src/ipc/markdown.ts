import { Type, type Static } from "@sinclair/typebox";

import type { IpcCommandResult } from "./descriptor.js";
import {
  CANCELLED,
  NOT_FOUND,
  REJECTED,
  ipcTransportErrors,
} from "./error-codes.js";
import {
  capabilitiesResponse,
  closeRequest,
  emptyRequest,
  emptyResponse,
  fileEventSchema,
  listRecentResponse,
  openFileRequest,
  openFileResponse,
  segmentSchema,
  sourceSchema,
} from "./markdown-document.js";

const closed = { additionalProperties: false } as const;

const NOT_MARKDOWN = "not_markdown" as const;
const PERMISSION_DENIED = "permission_denied" as const;
const DECODE_FAILED = "decode_failed" as const;
const TOO_LARGE = "too_large" as const;

const notFound = { code: NOT_FOUND, retryable: false as const };
const notMarkdown = { code: NOT_MARKDOWN, retryable: false as const };
const permissionDenied = {
  code: PERMISSION_DENIED,
  retryable: false as const,
};
const decodeFailed = { code: DECODE_FAILED, retryable: false as const };
const tooLarge = { code: TOO_LARGE, retryable: false as const };
const cancelled = { code: CANCELLED, retryable: false as const };
const rejected = { code: REJECTED, retryable: false as const };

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

const readFileRequest = Type.Object(
  {
    source: sourceSchema,
  },
  closed,
);

const readFileErrors = [
  notFound,
  permissionDenied,
  decodeFailed,
  tooLarge,
  ...ipcTransportErrors,
] as const;

const recentRequest = Type.Object(
  {
    recentId: segmentSchema,
  },
  closed,
);

const fileRequest = Type.Object(
  {
    fileId: segmentSchema,
  },
  closed,
);

const urlRequest = Type.Object(
  {
    url: Type.String(),
  },
  closed,
);

const idErrors = [notFound, ...ipcTransportErrors] as const;

const openExternalErrors = [rejected, ...ipcTransportErrors] as const;

/**
 * 对话框由 main 打开，或按 recentId 再打开。请求是 {} 或 { recentId }。
 * 用户取消对话框用已有的 cancelled。
 * 已暴露给 preload。打开响应含递归文档。
 */
export const openMarkdownFile = {
  channel: "markdown.openFile" as const,
  kind: "command" as const,
  request: openFileRequest,
  response: openFileResponse,
  errors: openFileErrors,
  idempotent: false as const,
  expose: true as const,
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
  expose: true as const,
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
  expose: true as const,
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
  expose: true as const,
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
  expose: true as const,
  transport: "invoke" as const,
};

/** 去抖后的文件事件。载荷是 MdFileEvent，不含绝对路径。 */
export const onMarkdownFileEvent = {
  channel: "markdown.onFileEvent" as const,
  kind: "event" as const,
  payload: fileEventSchema,
  errors: [] as const,
  expose: true as const,
  transport: "invoke" as const,
};

/**
 * 再读已打开的 source。成功体与打开成功体相同，不含绝对路径。
 * 没有对话框，所以没有 cancelled。已暴露给 preload。
 */
export const readMarkdownFile = {
  channel: "markdown.readFile" as const,
  kind: "command" as const,
  request: readFileRequest,
  response: openFileResponse,
  errors: readFileErrors,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

/** 只从最近列表去掉一项。不删磁盘文件。成功体为空对象。 */
export const removeMarkdownRecent = {
  channel: "markdown.removeRecent" as const,
  kind: "command" as const,
  request: recentRequest,
  response: emptyResponse,
  errors: idErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

/** 在文件管理器中显示。请求只有 fileId。成功体为空对象，不含路径。 */
export const revealMarkdownInFolder = {
  channel: "markdown.revealInFolder" as const,
  kind: "command" as const,
  request: fileRequest,
  response: emptyResponse,
  errors: idErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

/**
 * 按最近项 recentId 在文件管理器中显示。
 * 与 markdown.revealInFolder（按会话 fileId）是两条命令。
 * 成功体为空对象，不含路径。
 */
export const revealRecentMarkdownInFolder = {
  channel: "markdown.revealRecentInFolder" as const,
  kind: "command" as const,
  request: recentRequest,
  response: emptyResponse,
  errors: idErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

/**
 * 打开外部链接。请求只有 url。成功体为空对象。
 * 协议放行不在这个 schema 里。运行时拒绝用已有的 rejected。
 */
export const openMarkdownExternal = {
  channel: "markdown.openExternal" as const,
  kind: "command" as const,
  request: urlRequest,
  response: emptyResponse,
  errors: openExternalErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const markdownIpc = [
  openMarkdownFile,
  openMarkdownDropped,
  closeMarkdown,
  listMarkdownRecent,
  getMarkdownCapabilities,
  onMarkdownFileEvent,
  readMarkdownFile,
  removeMarkdownRecent,
  revealMarkdownInFolder,
  revealRecentMarkdownInFolder,
  openMarkdownExternal,
] as const;

type MarkdownCommand = Extract<
  (typeof markdownIpc)[number],
  { readonly kind: "command" }
>;

type MarkdownOperation<Channel extends string> =
  Channel extends `markdown.${infer Name}`
    ? Name extends `${string}.${string}`
      ? never
      : Name
    : never;

export type MarkdownCommands = {
  [Command in MarkdownCommand as MarkdownOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type MarkdownChannel = (typeof markdownIpc)[number]["channel"];

export type MarkdownOpenFileResult = Static<typeof openFileResponse>;
