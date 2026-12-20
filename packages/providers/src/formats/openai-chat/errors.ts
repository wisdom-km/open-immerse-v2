import type { ProviderFailure } from "@oi/contracts";

import { isRecord, parseJson, readString } from "../../json.js";
import { mapHttpStatus, requestIdFrom } from "../../http/status.js";

export function mapOpenAiChatError(
  status: number,
  headers: { get(name: string): string | null },
  bodyText: string,
  nowMs: number,
  secrets: readonly string[] = [],
): ProviderFailure {
  const parsed = parseJson(bodyText);
  const vendorCode = vendorCodeOf(parsed);
  const requestId = requestIdFrom(headers, ["x-request-id", "request-id"]);
  const mapped = mapHttpStatus(
    status,
    headers,
    nowMs,
    requestId,
    vendorCode,
    secrets,
  );
  if (vendorCode === "insufficient_quota") {
    return { ...mapped, kind: "quota", retryable: false };
  }
  return mapped;
}

function vendorCodeOf(parsed: unknown): string | null {
  if (!isRecord(parsed)) {
    return null;
  }
  if (isRecord(parsed["error"])) {
    return (
      readString(parsed["error"], "code") ?? readString(parsed["error"], "type")
    );
  }
  return readString(parsed, "code") ?? readString(parsed, "type");
}
