export type TermUseCaseError =
  | Readonly<{ code: "not_found" }>
  | Readonly<{ code: "provider_not_configured" }>
  | Readonly<{ code: "budget_exhausted" }>
  | Readonly<{ code: "budget_cap_unset" }>
  | Readonly<{ code: "consent_required" }>
  | Readonly<{ code: "egress_refused" }>
  | Readonly<{ code: "invalid_entry" }>;
