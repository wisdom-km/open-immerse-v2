export type IngestCode =
  | "not_found"
  | "rejected"
  | "not_started"
  | "route_missing"
  | "cancelled"
  | "consent_required"
  | "egress_refused"
  | "budget_exhausted";

export type IngestFailure = {
  readonly code: IngestCode;
};

export function ingestFailure(code: IngestCode): IngestFailure {
  return { code };
}
