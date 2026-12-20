import type { ProviderFailure } from "@oi/contracts";

export function providerFailure(
  partial: Partial<ProviderFailure> & Pick<ProviderFailure, "kind">,
): ProviderFailure {
  return {
    kind: partial.kind,
    retryable: partial.retryable ?? defaultRetryable(partial.kind),
    retryAfterMs: partial.retryAfterMs ?? null,
    httpStatus: partial.httpStatus ?? null,
    vendorCode: partial.vendorCode ?? null,
    requestId: partial.requestId ?? null,
  };
}

function defaultRetryable(kind: ProviderFailure["kind"]): boolean {
  return (
    kind === "rate_limited" || kind === "service_failed" || kind === "timeout"
  );
}

export function unknownUsage(): {
  requests: "unknown";
  pages: "unknown";
  tokens: "unknown";
} {
  return { requests: "unknown", pages: "unknown", tokens: "unknown" };
}

export function chatUsage(tokens: number | "unknown"): {
  requests: 1;
  pages: "unknown";
  tokens: number | "unknown";
} {
  return { requests: 1, pages: "unknown", tokens };
}
