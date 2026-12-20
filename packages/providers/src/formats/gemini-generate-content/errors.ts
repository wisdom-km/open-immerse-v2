import type { ProviderFailure } from "@oi/contracts";

import { isRecord, parseJson, readNumber, readString } from "../../json.js";
import { mapHttpStatus, requestIdFrom } from "../../http/status.js";

export function mapGeminiError(
  status: number,
  headers: { get(name: string): string | null },
  bodyText: string,
  nowMs: number,
  secrets: readonly string[] = [],
): ProviderFailure {
  const parsed = parseJson(bodyText);
  const vendorCode = vendorCodeOf(parsed);
  const requestId = requestIdFrom(headers, ["x-request-id"]);
  const mapped = mapHttpStatus(
    status,
    headers,
    nowMs,
    requestId,
    vendorCode,
    secrets,
  );
  if (vendorCode === "RESOURCE_EXHAUSTED") {
    return { ...mapped, kind: "rate_limited", retryable: true };
  }
  if (vendorCode === "UNAUTHENTICATED" || vendorCode === "PERMISSION_DENIED") {
    return { ...mapped, kind: "auth", retryable: false };
  }
  return mapped;
}

function vendorCodeOf(parsed: unknown): string | null {
  if (!isRecord(parsed) || !isRecord(parsed["error"])) {
    return null;
  }
  return (
    readString(parsed["error"], "status") ??
    (readNumber(parsed["error"], "code") !== null
      ? String(readNumber(parsed["error"], "code"))
      : null)
  );
}
