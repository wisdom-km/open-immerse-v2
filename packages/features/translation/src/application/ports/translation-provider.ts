import type { Reservation, UsageReport } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { TranslatePrompt } from "../../domain/prompts/translate-block.js";
import type { ProviderFailureKind } from "../../domain/failure-kind.js";

export type TranslationProviderFailure = Readonly<{
  kind: ProviderFailureKind | "cancelled" | "unparseable_output";
  retryable: boolean;
  retryAfterMs: number | null;
}>;

export type TranslationProviderSuccess = Readonly<{
  text: string;
  usage: UsageReport;
}>;

export type TranslationProviderRequest = Readonly<{
  prompt: TranslatePrompt;
  reservation: Reservation;
}>;

export type TranslationCancel = Readonly<{
  aborted: boolean;
}>;

export interface TranslationProvider {
  capabilities(): Readonly<{
    streaming: boolean;
    idempotent: boolean;
    contextTokens: number;
  }>;
  translate(
    request: TranslationProviderRequest,
    signal?: TranslationCancel,
  ): Promise<Result<TranslationProviderSuccess, TranslationProviderFailure>>;
}
