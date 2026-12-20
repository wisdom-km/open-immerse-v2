import type { GetAiService } from "../application/use-cases/get-ai-service.js";
import type { GetAiServiceStatus } from "../application/use-cases/get-ai-service-status.js";
import type { SaveAiService } from "../application/use-cases/save-ai-service.js";
import type { AiServiceCapability } from "../domain/ai-service-record.js";
import type { AiServiceDraft } from "../domain/provider-config-validate.js";

export function createSaveAiServiceHandler(deps: {
  readonly save: SaveAiService;
}) {
  return (input: unknown) => Promise.resolve(translateSave(deps.save, input));
}

export function createGetAiServiceStatusHandler(deps: {
  readonly status: GetAiServiceStatus;
}) {
  return () => Promise.resolve(translateStatus(deps.status));
}

export function createGetAiServiceHandler(deps: {
  readonly read: GetAiService;
}) {
  return (capability: AiServiceCapability) =>
    Promise.resolve(deps.read({ capability }));
}

function translateSave(save: SaveAiService, input: unknown) {
  const draft = draftFromUnknown(input);
  if (draft === undefined) {
    return failed("save_failed");
  }
  const result = save(draft);
  if (result.ok) {
    return { ok: true as const, value: result.value };
  }
  return failed(result.error.code);
}

function translateStatus(status: GetAiServiceStatus) {
  const result = status({});
  if (result.ok) {
    return { ok: true as const, value: result.value };
  }
  return {
    ok: false as const,
    error: { code: result.error.code, retryable: false as const },
  };
}

function failed(code: "save_failed" | "secret_unavailable") {
  return { ok: false as const, error: { code, retryable: false as const } };
}

function draftFromUnknown(input: unknown): AiServiceDraft | undefined {
  if (!isRecord(input)) {
    return undefined;
  }
  const capability = text(input.capability);
  const vendorId = text(input.vendorId);
  const format = text(input.format);
  const baseUrl = text(input.baseUrl);
  const modelId = text(input.modelId);
  const secret = text(input.secret);
  const allowedHosts = hostList(input.allowedHosts);
  if (
    capability === undefined ||
    vendorId === undefined ||
    format === undefined ||
    baseUrl === undefined ||
    modelId === undefined ||
    secret === undefined ||
    allowedHosts === undefined
  ) {
    return undefined;
  }
  return {
    capability,
    vendorId,
    format,
    baseUrl,
    modelId,
    allowedHosts,
    secret,
  };
}

function hostList(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value) || value.length === 0) {
    return undefined;
  }
  const hosts: string[] = [];
  for (const item of value) {
    const host = text(item);
    if (host === undefined) {
      return undefined;
    }
    hosts.push(host);
  }
  return hosts;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
