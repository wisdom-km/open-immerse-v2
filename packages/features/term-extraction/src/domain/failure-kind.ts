export type TermFailureKind = "network" | "model_error" | "budget_exhausted";

export type TermProviderFailureKind =
  | "auth"
  | "quota"
  | "rate_limited"
  | "invalid_request"
  | "too_large"
  | "service_failed"
  | "timeout"
  | "unparseable_output"
  | "cancelled";

export function classifyTermFailure(
  kind: TermProviderFailureKind | "budget_exhausted",
): TermFailureKind | "cancelled" {
  if (kind === "cancelled") {
    return "cancelled";
  }
  if (kind === "budget_exhausted") {
    return "budget_exhausted";
  }
  if (kind === "timeout" || kind === "rate_limited") {
    return "network";
  }
  return "model_error";
}

export function isRetryableTermFailure(kind: TermFailureKind): boolean {
  return kind === "network" || kind === "model_error";
}
