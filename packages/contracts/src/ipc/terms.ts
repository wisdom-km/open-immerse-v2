import {
  glossaryAddResultSchema,
  glossaryDeleteRequestSchema,
  glossaryDeleteResponseSchema,
  glossaryEntrySchema,
  glossaryListRequestSchema,
  glossaryListResponseSchema,
  termsChangedPayloadSchema,
  termsDocumentRequestSchema,
  termsCancelExtractionRequestSchema,
  termsExtractionConsentRequestSchema,
  termsRetryResponseSchema,
  termsStateSchema,
} from "../terms.js";
import type { IpcCommandResult } from "./descriptor.js";
import {
  BUDGET_CAP_UNSET,
  BUDGET_EXHAUSTED,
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

const extractionErrors = [
  notFound,
  providerNotConfigured,
  budgetExhausted,
  budgetCapUnset,
  consentRequired,
  egressRefused,
  ...ipcTransportErrors,
] as const;

/**
 * 本文术语状态。桌面主进程注册真实 handler 后开放。
 * 长任务的进度与结果经 terms.onChanged 推送。
 */
export const getTerms = {
  channel: "terms.get" as const,
  kind: "command" as const,
  request: termsDocumentRequestSchema,
  response: termsStateSchema,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const answerExtractionConsent = {
  channel: "terms.answerExtractionConsent" as const,
  kind: "command" as const,
  request: termsExtractionConsentRequestSchema,
  response: termsStateSchema,
  errors: extractionErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

/** 长任务立即返回 jobId（ARCH §2.4）。 */
export const retryExtraction = {
  channel: "terms.retry" as const,
  kind: "command" as const,
  request: termsDocumentRequestSchema,
  response: termsRetryResponseSchema,
  errors: extractionErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

/** 中止进行中的抽取。成功后状态回到 declined。 */
export const cancelExtraction = {
  channel: "terms.cancelExtraction" as const,
  kind: "command" as const,
  request: termsCancelExtractionRequestSchema,
  response: termsStateSchema,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const listGlossary = {
  channel: "terms.listGlossary" as const,
  kind: "command" as const,
  request: glossaryListRequestSchema,
  response: glossaryListResponseSchema,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const addGlossaryEntry = {
  channel: "terms.addGlossaryEntry" as const,
  kind: "command" as const,
  request: glossaryEntrySchema,
  response: glossaryAddResultSchema,
  errors: ipcTransportErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const updateGlossaryEntry = {
  channel: "terms.updateGlossaryEntry" as const,
  kind: "command" as const,
  request: glossaryEntrySchema,
  response: glossaryEntrySchema,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const deleteGlossaryEntry = {
  channel: "terms.deleteGlossaryEntry" as const,
  kind: "command" as const,
  request: glossaryDeleteRequestSchema,
  response: glossaryDeleteResponseSchema,
  errors: [notFound, ...ipcTransportErrors] as const,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const onTermsChanged = {
  channel: "terms.onChanged" as const,
  kind: "event" as const,
  payload: termsChangedPayloadSchema,
  errors: [] as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const termsIpc = [
  getTerms,
  answerExtractionConsent,
  retryExtraction,
  cancelExtraction,
  listGlossary,
  addGlossaryEntry,
  updateGlossaryEntry,
  deleteGlossaryEntry,
  onTermsChanged,
] as const;

type TermsCommand = Extract<
  (typeof termsIpc)[number],
  { readonly kind: "command" }
>;

type TermsOperation<Channel extends string> =
  Channel extends `terms.${infer Name}`
    ? Name extends `${string}.${string}`
      ? never
      : Name
    : never;

export type TermsCommands = {
  [Command in TermsCommand as TermsOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type TermsChannel = (typeof termsIpc)[number]["channel"];
