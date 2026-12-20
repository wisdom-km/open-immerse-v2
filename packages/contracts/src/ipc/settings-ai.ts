import { Type } from "@sinclair/typebox";

import {
  aiServiceBindingSchema,
  aiServiceCapabilitySchema,
  aiServiceStatusSchema,
  chatApiFormatSchema,
} from "../provider-config.js";
import type { IpcCommandResult } from "./descriptor.js";
import { SAVE_FAILED, parseServiceReadErrors } from "./error-codes.js";

const closed = { additionalProperties: false } as const;

const nonEmpty = Type.String({ minLength: 1 });

/**
 * 写入多模态或翻译服务。secret 只在这条请求里。
 * 响应不带 secret、secretRef 或路径。
 * 阶段 3 接线前 expose 为 false。不改已暴露的解析服务通道。
 */
const saveAiServiceRequest = Type.Object(
  {
    capability: aiServiceCapabilitySchema,
    vendorId: nonEmpty,
    format: chatApiFormatSchema,
    baseUrl: nonEmpty,
    modelId: nonEmpty,
    allowedHosts: Type.Array(nonEmpty, { minItems: 1 }),
    secret: nonEmpty,
  },
  closed,
);

const emptyRequest = Type.Object({}, closed);

const saveFailed = { code: SAVE_FAILED, retryable: false as const };

export const saveAiService = {
  channel: "settings.saveAiService" as const,
  kind: "command" as const,
  request: saveAiServiceRequest,
  response: aiServiceBindingSchema,
  errors: [...parseServiceReadErrors, saveFailed] as const,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const getAiServiceStatus = {
  channel: "settings.getAiServiceStatus" as const,
  kind: "command" as const,
  request: emptyRequest,
  response: aiServiceStatusSchema,
  errors: parseServiceReadErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const settingsAiIpc = [saveAiService, getAiServiceStatus] as const;

type SettingsAiCommand = Extract<
  (typeof settingsAiIpc)[number],
  { readonly kind: "command" }
>;

type SettingsAiOperation<Channel extends string> =
  Channel extends `settings.${infer Name}`
    ? Name extends `${string}.${string}`
      ? never
      : Name
    : never;

export type SettingsAiCommands = {
  [Command in SettingsAiCommand as SettingsAiOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type SettingsAiChannel = (typeof settingsAiIpc)[number]["channel"];
