import type { Reservation, UsageReport } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { ExtractionPrompt } from "../../domain/extraction-prompt.js";
import type { TermProviderFailureKind } from "../../domain/failure-kind.js";

export type TermExtractionCancel = Readonly<{
  aborted: boolean;
}>;

export type TermExtractionProviderFailure = Readonly<{
  kind: TermProviderFailureKind;
  retryable: boolean;
  retryAfterMs: number | null;
}>;

export type TermExtractionProviderSuccess = Readonly<{
  text: string;
  usage: UsageReport;
}>;

export type TermExtractionProviderRequest = Readonly<{
  prompt: ExtractionPrompt;
  reservation: Reservation;
}>;

export interface TermExtractionProvider {
  capabilities(): Readonly<{
    streaming: boolean;
    idempotent: boolean;
  }>;
  extract(
    request: TermExtractionProviderRequest,
    signal?: TermExtractionCancel,
  ): Promise<
    Result<TermExtractionProviderSuccess, TermExtractionProviderFailure>
  >;
}
