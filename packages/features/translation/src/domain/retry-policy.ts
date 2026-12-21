import type { ClassifiedFailure, ProviderFailureKind } from "./failure-kind.js";

/** 含首次请求在内的尝试上限。有界，用尽即停。 */
export const MAX_TRANSLATION_ATTEMPTS = 3;

const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 8000;

export type RetryDecision =
  | Readonly<{ retry: false }>
  | Readonly<{ retry: true; delayMs: number }>;

export type RetryInput = Readonly<{
  attempt: number;
  classified: ClassifiedFailure;
  providerKind: ProviderFailureKind | null;
  retryable: boolean;
  retryAfterMs: number | null;
  idempotent: boolean;
}>;

function backoffMs(attempt: number): number {
  const delay = BASE_BACKOFF_MS * 2 ** Math.max(0, attempt - 1);
  return delay > MAX_BACKOFF_MS ? MAX_BACKOFF_MS : delay;
}

function providerMayRetry(kind: ProviderFailureKind | null): boolean {
  return (
    kind === "timeout" || kind === "rate_limited" || kind === "service_failed"
  );
}

/** 块级重试：校验失败、鉴权、配额、非法请求与预算拒绝都不自动重发。 */
export function decideRetry(input: RetryInput): RetryDecision {
  if (input.attempt >= MAX_TRANSLATION_ATTEMPTS) {
    return { retry: false };
  }
  if (input.classified.kind !== "block") {
    return { retry: false };
  }
  if (input.classified.failureKind === "check_failed") {
    return { retry: false };
  }
  // 不支持幂等的超时可能已到达上游并计费，不自动重发（ARCHITECTURE §7.8）。
  if (input.providerKind === "timeout" && !input.idempotent) {
    return { retry: false };
  }
  if (!input.retryable || !providerMayRetry(input.providerKind)) {
    if (
      input.classified.failureKind === "network" &&
      input.providerKind === null
    ) {
      return { retry: true, delayMs: backoffMs(input.attempt) };
    }
    return { retry: false };
  }
  if (input.providerKind === "rate_limited") {
    return {
      retry: true,
      delayMs:
        input.retryAfterMs === null ? BASE_BACKOFF_MS : input.retryAfterMs,
    };
  }
  return { retry: true, delayMs: backoffMs(input.attempt) };
}
