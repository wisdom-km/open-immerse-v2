import { Type } from "@sinclair/typebox";

import {
  qaAskRequestSchema,
  qaAskResponseSchema,
  qaCancelRequestSchema,
  qaCancelResponseSchema,
  qaGetSessionRequestSchema,
  qaGetSessionResponseSchema,
  qaGetSnapshotRequestSchema,
  qaListSessionsRequestSchema,
  qaSessionSchema,
  qaStreamSnapshotSchema,
} from "../qa.js";
import type { IpcCommandResult } from "./descriptor.js";
import {
  BUDGET_CAP_UNSET,
  BUDGET_EXHAUSTED,
  CANCELLED,
  CONSENT_REQUIRED,
  EGRESS_REFUSED,
  NOT_FOUND,
  PROVIDER_NOT_CONFIGURED,
  ipcTransportErrors,
} from "./error-codes.js";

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
const consentRequired = {
  code: CONSENT_REQUIRED,
  retryable: false as const,
};
const egressRefused = {
  code: EGRESS_REFUSED,
  retryable: false as const,
};
const cancelled = { code: CANCELLED, retryable: false as const };

const readErrors = [notFound, ...ipcTransportErrors] as const;

const askErrors = [
  notFound,
  providerNotConfigured,
  budgetExhausted,
  budgetCapUnset,
  consentRequired,
  egressRefused,
  cancelled,
  ...ipcTransportErrors,
] as const;

/** 本批只定义契约。桌面 handler 未接，expose 一律 false。 */
export const listQaSessions = {
  channel: "qa.listSessions" as const,
  kind: "command" as const,
  request: qaListSessionsRequestSchema,
  response: Type.Array(qaSessionSchema),
  errors: readErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const getQaSession = {
  channel: "qa.getSession" as const,
  kind: "command" as const,
  request: qaGetSessionRequestSchema,
  response: qaGetSessionResponseSchema,
  errors: readErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

/** 长任务立即返回 jobId（ARCH §2.4）。 */
export const askQa = {
  channel: "qa.ask" as const,
  kind: "command" as const,
  request: qaAskRequestSchema,
  response: qaAskResponseSchema,
  errors: askErrors,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const cancelQa = {
  channel: "qa.cancel" as const,
  kind: "command" as const,
  request: qaCancelRequestSchema,
  response: qaCancelResponseSchema,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const getQaSnapshot = {
  channel: "qa.getSnapshot" as const,
  kind: "command" as const,
  request: qaGetSnapshotRequestSchema,
  response: qaStreamSnapshotSchema,
  errors: readErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const onQaAnswerDelta = {
  channel: "qa.onAnswerDelta" as const,
  kind: "event" as const,
  payload: qaStreamSnapshotSchema,
  errors: [] as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const qaIpc = [
  listQaSessions,
  getQaSession,
  askQa,
  cancelQa,
  getQaSnapshot,
  onQaAnswerDelta,
] as const;

type QaCommand = Extract<(typeof qaIpc)[number], { readonly kind: "command" }>;

type QaOperation<Channel extends string> = Channel extends `qa.${infer Name}`
  ? Name extends `${string}.${string}`
    ? never
    : Name
  : never;

export type QaCommands = {
  [Command in QaCommand as QaOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type QaChannel = (typeof qaIpc)[number]["channel"];
