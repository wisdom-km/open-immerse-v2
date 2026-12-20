export type TranslationFailureKind = "check_failed" | "network" | "model_error";

export type ProviderFailureKind =
  | "auth"
  | "quota"
  | "rate_limited"
  | "invalid_request"
  | "too_large"
  | "service_failed"
  | "timeout";

export type FailureSource =
  | Readonly<{ kind: "integrity_check" }>
  | Readonly<{ kind: "network" }>
  | Readonly<{ kind: "unparseable_output" }>
  | Readonly<{ kind: "provider"; providerKind: ProviderFailureKind }>
  | Readonly<{ kind: "budget_exhausted" }>
  | Readonly<{ kind: "consent_required" }>
  | Readonly<{ kind: "cancelled" }>;

export type ClassifiedFailure =
  | Readonly<{ kind: "block"; failureKind: TranslationFailureKind }>
  | Readonly<{ kind: "budget_exhausted" }>
  | Readonly<{ kind: "consent_required" }>
  | Readonly<{ kind: "cancelled" }>;

function fromProvider(
  providerKind: ProviderFailureKind,
): TranslationFailureKind {
  if (providerKind === "timeout" || providerKind === "rate_limited") {
    return "network";
  }
  return "model_error";
}

/**
 * 块失败只映射到 check_failed / network / model_error。
 * budget_exhausted 留在页级错误，不写入 failureKind。
 */
export function classifyTranslationFailure(
  source: FailureSource,
): ClassifiedFailure {
  if (source.kind === "budget_exhausted") {
    return { kind: "budget_exhausted" };
  }
  if (source.kind === "consent_required") {
    return { kind: "consent_required" };
  }
  if (source.kind === "cancelled") {
    return { kind: "cancelled" };
  }
  if (source.kind === "integrity_check") {
    return { kind: "block", failureKind: "check_failed" };
  }
  if (source.kind === "network") {
    return { kind: "block", failureKind: "network" };
  }
  if (source.kind === "unparseable_output") {
    return { kind: "block", failureKind: "model_error" };
  }
  return { kind: "block", failureKind: fromProvider(source.providerKind) };
}
