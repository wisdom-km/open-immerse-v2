import { Type } from "@sinclair/typebox";

import type { IpcCommandResult } from "./descriptor.js";
import { REJECTED, ipcTransportErrors } from "./error-codes.js";
import {
  closeMarkdown,
  decodeFailed,
  emptyResponse,
  getMarkdownCapabilities,
  listMarkdownRecent,
  notFound,
  onMarkdownFileEvent,
  openFileResponse,
  openMarkdownDropped,
  openMarkdownFile,
  permissionDenied,
  segmentSchema,
  sourceSchema,
  tooLarge,
} from "./markdown.js";

const closed = { additionalProperties: false } as const;

const rejected = { code: REJECTED, retryable: false as const };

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
 * 再读已打开的 source。成功体与打开成功体相同，不含绝对路径。
 * 没有对话框，所以没有 cancelled。expose 仍为 false。
 */
export const readMarkdownFile = {
  channel: "markdown.readFile" as const,
  kind: "command" as const,
  request: readFileRequest,
  response: openFileResponse,
  errors: readFileErrors,
  idempotent: true as const,
  expose: false as const,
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
  expose: false as const,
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
  expose: false as const,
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
  expose: false as const,
  transport: "invoke" as const,
};

export {
  closeMarkdown,
  getMarkdownCapabilities,
  listMarkdownRecent,
  onMarkdownFileEvent,
  openMarkdownDropped,
  openMarkdownFile,
};

export type { MarkdownOpenFileResult } from "./markdown.js";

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
