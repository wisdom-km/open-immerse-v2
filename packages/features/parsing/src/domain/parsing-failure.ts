export type ParsingCode =
  | "cancelled"
  | "invalid_input"
  | "page_mismatch"
  | "provider_failed"
  | "network"
  | "invalid_response"
  | "budget_exhausted";

export type ParsingFailure = {
  readonly code: ParsingCode;
  readonly retryable: boolean;
};

const RETRYABLE: Record<ParsingCode, boolean> = {
  cancelled: false,
  invalid_input: false,
  page_mismatch: false,
  provider_failed: true,
  network: true,
  invalid_response: false,
  budget_exhausted: false,
};

export function parsingFailure(
  code: ParsingCode,
  retryable: boolean = RETRYABLE[code],
): ParsingFailure {
  return { code, retryable };
}
