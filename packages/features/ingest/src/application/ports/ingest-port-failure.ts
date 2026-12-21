export type IngestPortCode =
  | "cancelled"
  | "rejected"
  | "not_found"
  | "provider_failed"
  | "budget_exhausted"
  | "consent_required"
  | "egress_refused";

export type IngestPortFailure = {
  readonly code: IngestPortCode;
  readonly retryable: boolean;
};

const RETRYABLE: Record<IngestPortCode, boolean> = {
  cancelled: false,
  rejected: false,
  not_found: false,
  provider_failed: true,
  budget_exhausted: false,
  consent_required: false,
  egress_refused: false,
};

export function ingestPortFailure(
  code: IngestPortCode,
  retryable: boolean = RETRYABLE[code],
): IngestPortFailure {
  return { code, retryable };
}
