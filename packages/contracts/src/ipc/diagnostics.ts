import { Type } from "@sinclair/typebox";

import type { IpcCommandResult } from "./descriptor.js";
import { EXPORT_FAILED, NOT_FOUND, ipcTransportErrors } from "./error-codes.js";

const closed = { additionalProperties: false } as const;

const emptyRequest = Type.Object({}, closed);

const revealLabel = Type.Union([
  Type.Literal("在访达中显示"),
  Type.Literal("在资源管理器中显示"),
  Type.Literal("在文件管理器中显示"),
]);

const stateResponse = Type.Object(
  {
    debugEnabled: Type.Boolean(),
    logName: Type.Literal("调试日志"),
    revealLabel,
  },
  closed,
);

const debugChange = Type.Union([
  Type.Object({ enabled: Type.Literal(true) }, closed),
  Type.Object(
    { enabled: Type.Literal(false), deleteFiles: Type.Boolean() },
    closed,
  ),
]);

const debugResponse = Type.Object({ debugEnabled: Type.Boolean() }, closed);

const clearedResponse = Type.Object({ cleared: Type.Literal(true) }, closed);

const exportResponse = Type.Union([
  Type.Object({ cancelled: Type.Literal(true) }, closed),
  Type.Object(
    {
      fileName: Type.String({
        minLength: 1,
        pattern: "^[^/\\\\]+$",
      }),
    },
    closed,
  ),
]);

const revealedResponse = Type.Object({ revealed: Type.Literal(true) }, closed);

const exportFailed = { code: EXPORT_FAILED, retryable: false as const };
const notFound = { code: NOT_FOUND, retryable: false as const };

export const getDiagnosticState = {
  channel: "diagnostics.getState" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: stateResponse,
  errors: ipcTransportErrors,
  idempotent: true as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const setDiagnosticDebugMode = {
  channel: "diagnostics.setDebugMode" as const,
  kind: "command" as const,
  request: debugChange,
  response: debugResponse,
  errors: ipcTransportErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const clearDiagnosticLogs = {
  channel: "diagnostics.clearDebugLogs" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: clearedResponse,
  errors: ipcTransportErrors,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const exportDiagnosticPack = {
  channel: "diagnostics.exportPack" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: exportResponse,
  errors: [...ipcTransportErrors, exportFailed] as const,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const revealDiagnosticLogs = {
  channel: "diagnostics.revealLogs" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: revealedResponse,
  errors: [...ipcTransportErrors, notFound] as const,
  idempotent: false as const,
  expose: true as const,
  transport: "invoke" as const,
};

export const diagnosticsIpc = [
  getDiagnosticState,
  setDiagnosticDebugMode,
  clearDiagnosticLogs,
  exportDiagnosticPack,
  revealDiagnosticLogs,
] as const;

type DiagnosticsCommand = Extract<
  (typeof diagnosticsIpc)[number],
  { readonly kind: "command" }
>;

type DiagnosticsOperation<Channel extends string> =
  Channel extends `diagnostics.${infer Name}`
    ? Name extends `${string}.${string}`
      ? never
      : Name
    : never;

export type DiagnosticsCommands = {
  [Command in DiagnosticsCommand as DiagnosticsOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type DiagnosticsChannel = (typeof diagnosticsIpc)[number]["channel"];
