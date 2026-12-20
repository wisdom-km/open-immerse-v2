import type { ProviderFailure } from "@oi/contracts";

import { providerFailure } from "../failure.js";
import { retryAfterMs } from "./retry-after.js";

export function mapHttpStatus(
  status: number,
  headers: { get(name: string): string | null },
  nowMs: number,
  requestId: string | null,
  vendorCode: string | null,
): ProviderFailure {
  if (status === 401 || status === 403) {
    return providerFailure({
      kind: "auth",
      httpStatus: status,
      requestId,
      vendorCode,
    });
  }
  if (status === 402) {
    return providerFailure({
      kind: "quota",
      httpStatus: status,
      requestId,
      vendorCode,
    });
  }
  if (status === 408) {
    return providerFailure({
      kind: "timeout",
      httpStatus: status,
      requestId,
      vendorCode,
    });
  }
  if (status === 413) {
    return providerFailure({
      kind: "too_large",
      httpStatus: status,
      requestId,
      vendorCode,
    });
  }
  if (status === 429) {
    return providerFailure({
      kind: "rate_limited",
      httpStatus: status,
      requestId,
      vendorCode,
      retryAfterMs: retryAfterMs(headers.get("retry-after"), nowMs),
    });
  }
  if (status === 400 || status === 404 || status === 422) {
    return providerFailure({
      kind: "invalid_request",
      httpStatus: status,
      requestId,
      vendorCode,
    });
  }
  if (status >= 500) {
    return providerFailure({
      kind: "service_failed",
      httpStatus: status,
      requestId,
      vendorCode,
    });
  }
  return providerFailure({
    kind: "service_failed",
    httpStatus: status,
    requestId,
    vendorCode,
  });
}

export function requestIdFrom(
  headers: { get(name: string): string | null },
  names: readonly string[],
): string | null {
  for (const name of names) {
    const value = headers.get(name);
    if (value !== null && value !== "") {
      return value;
    }
  }
  return null;
}
