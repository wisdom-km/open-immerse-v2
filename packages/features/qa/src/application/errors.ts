export type QaUseCaseError = Readonly<{
  code:
    | "not_found"
    | "provider_not_configured"
    | "budget_exhausted"
    | "budget_cap_unset"
    | "consent_required"
    | "egress_refused"
    | "cancelled"
    | "invalid_request";
}>;
