import type { SaveParseService } from "../application/use-cases/save-parse-service.js";
import type { ParseServiceDraft } from "../domain/accept-parse-service.js";

export function createSaveParseServiceHandler(deps: {
  readonly save: SaveParseService;
}) {
  return (input: unknown) => Promise.resolve(translateSave(deps.save, input));
}

function translateSave(save: SaveParseService, input: unknown) {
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

function failed(code: "save_failed" | "secret_unavailable") {
  return { ok: false as const, error: { code, retryable: false as const } };
}

function draftFromUnknown(input: unknown): ParseServiceDraft | undefined {
  if (!isRecord(input)) {
    return undefined;
  }
  const vendorId = text(input.vendorId);
  const format = text(input.format);
  const baseUrl = text(input.baseUrl);
  const modelId = text(input.modelId);
  const secret = text(input.secret);
  const allowedHosts = hostList(input.allowedHosts);
  if (
    vendorId === undefined ||
    format === undefined ||
    baseUrl === undefined ||
    modelId === undefined ||
    secret === undefined ||
    allowedHosts === undefined
  ) {
    return undefined;
  }
  return { vendorId, format, baseUrl, modelId, allowedHosts, secret };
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
