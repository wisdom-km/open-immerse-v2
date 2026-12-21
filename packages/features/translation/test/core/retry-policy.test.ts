import { expect, it } from "vitest";

import {
  MAX_TRANSLATION_ATTEMPTS,
  classifyTranslationFailure,
  decideRetry,
} from "../../src/index.js";

it("retries timeout with bounded backoff and stops at the attempt cap", () => {
  const classified = classifyTranslationFailure({
    kind: "provider",
    providerKind: "timeout",
  });
  expect(
    decideRetry({
      attempt: 1,
      classified,
      providerKind: "timeout",
      retryable: true,
      retryAfterMs: null,
      idempotent: true,
    }),
  ).toEqual({ retry: true, delayMs: 1000 });
  expect(
    decideRetry({
      attempt: MAX_TRANSLATION_ATTEMPTS,
      classified,
      providerKind: "timeout",
      retryable: true,
      retryAfterMs: null,
      idempotent: true,
    }),
  ).toEqual({ retry: false });
});

it("does not retry timeout when the provider is not idempotent", () => {
  expect(
    decideRetry({
      attempt: 1,
      classified: classifyTranslationFailure({
        kind: "provider",
        providerKind: "timeout",
      }),
      providerKind: "timeout",
      retryable: true,
      retryAfterMs: null,
      idempotent: false,
    }),
  ).toEqual({ retry: false });
});

it("honors retryAfterMs when the provider is rate limited", () => {
  expect(
    decideRetry({
      attempt: 1,
      classified: classifyTranslationFailure({
        kind: "provider",
        providerKind: "rate_limited",
      }),
      providerKind: "rate_limited",
      retryable: true,
      retryAfterMs: 2500,
      idempotent: false,
    }),
  ).toEqual({ retry: true, delayMs: 2500 });
});

it("retries service_failed when the provider is not idempotent", () => {
  expect(
    decideRetry({
      attempt: 1,
      classified: classifyTranslationFailure({
        kind: "provider",
        providerKind: "service_failed",
      }),
      providerKind: "service_failed",
      retryable: true,
      retryAfterMs: null,
      idempotent: false,
    }),
  ).toEqual({ retry: true, delayMs: 1000 });
});

it("does not retry check_failed, auth, quota, or budget_exhausted", () => {
  expect(
    decideRetry({
      attempt: 1,
      classified: classifyTranslationFailure({ kind: "integrity_check" }),
      providerKind: null,
      retryable: true,
      retryAfterMs: null,
      idempotent: true,
    }),
  ).toEqual({ retry: false });
  expect(
    decideRetry({
      attempt: 1,
      classified: classifyTranslationFailure({
        kind: "provider",
        providerKind: "auth",
      }),
      providerKind: "auth",
      retryable: false,
      retryAfterMs: null,
      idempotent: true,
    }),
  ).toEqual({ retry: false });
  expect(
    decideRetry({
      attempt: 1,
      classified: classifyTranslationFailure({ kind: "budget_exhausted" }),
      providerKind: null,
      retryable: false,
      retryAfterMs: null,
      idempotent: true,
    }),
  ).toEqual({ retry: false });
});
