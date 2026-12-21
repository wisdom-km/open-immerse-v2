import type { ProviderFailure } from "../application/ports/provider-call.js";

import type { TermExtractionProviderFailure } from "../application/ports/term-extraction-provider.js";

export function mapTermFailure(
  failure: ProviderFailure,
  cancelled: boolean,
): TermExtractionProviderFailure {
  if (cancelled) {
    return cancelledFailure();
  }
  if (failure.kind === "timeout") {
    return {
      kind: "timeout",
      retryable: true,
      retryAfterMs: failure.retryAfterMs,
    };
  }
  return {
    kind: failure.kind,
    retryable: failure.retryable,
    retryAfterMs: failure.retryAfterMs,
  };
}

export function cancelledFailure(): TermExtractionProviderFailure {
  return { kind: "cancelled", retryable: false, retryAfterMs: null };
}

export function unparseableFailure(): TermExtractionProviderFailure {
  return {
    kind: "unparseable_output",
    retryable: false,
    retryAfterMs: null,
  };
}
