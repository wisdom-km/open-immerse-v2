import type { ProviderFailure } from "@oi/contracts";

import { isRecord, parseJson, readString } from "../../json.js";
import { mapHttpStatus, requestIdFrom } from "../../http/status.js";

export function mapAnthropicError(
  status: number,
  headers: { get(name: string): string | null },
  bodyText: string,
  nowMs: number,
  secrets: readonly string[] = [],
): ProviderFailure {
  const parsed = parseJson(bodyText);
  const vendorCode = vendorCodeOf(parsed);
  const requestId = requestIdFrom(headers, ["request-id", "x-request-id"]);
  const mapped = mapHttpStatus(
    status,
    headers,
    nowMs,
    requestId,
    vendorCode,
    secrets,
  );
  if (vendorCode === "request_too_large" || status === 413) {
    return { ...mapped, kind: "too_large", retryable: false };
  }
  return mapped;
}

function vendorCodeOf(parsed: unknown): string | null {
  if (!isRecord(parsed)) {
    return null;
  }
  if (isRecord(parsed["error"])) {
    return readString(parsed["error"], "type");
  }
  return readString(parsed, "type");
}
