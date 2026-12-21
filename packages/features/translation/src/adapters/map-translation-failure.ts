import type { ProviderFailure } from "../application/ports/provider-call.js";

import type { TranslationProviderFailure } from "../application/ports/translation-provider.js";

/** 非用户取消的 timeout 记为可重试超时；只有调用方取消才是 cancelled。 */
export function mapTranslationFailure(
  failure: ProviderFailure,
  cancelled: boolean,
): TranslationProviderFailure {
  if (cancelled) {
    return { kind: "cancelled", retryable: false, retryAfterMs: null };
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

export function cancelledFailure(): TranslationProviderFailure {
  return { kind: "cancelled", retryable: false, retryAfterMs: null };
}

export function unparseableFailure(): TranslationProviderFailure {
  return {
    kind: "unparseable_output",
    retryable: false,
    retryAfterMs: null,
  };
}
