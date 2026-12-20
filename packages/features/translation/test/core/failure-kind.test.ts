import { expect, it } from "vitest";

import { classifyTranslationFailure } from "../../src/index.js";

it("maps integrity check failure to check_failed", () => {
  expect(classifyTranslationFailure({ kind: "integrity_check" })).toEqual({
    kind: "block",
    failureKind: "check_failed",
  });
});

it("maps timeout and rate_limited to network", () => {
  expect(
    classifyTranslationFailure({ kind: "provider", providerKind: "timeout" }),
  ).toEqual({ kind: "block", failureKind: "network" });
  expect(
    classifyTranslationFailure({
      kind: "provider",
      providerKind: "rate_limited",
    }),
  ).toEqual({ kind: "block", failureKind: "network" });
  expect(classifyTranslationFailure({ kind: "network" })).toEqual({
    kind: "block",
    failureKind: "network",
  });
});

it("maps auth, quota, invalid_request, too_large, service_failed, and unparseable output to model_error", () => {
  for (const providerKind of [
    "auth",
    "quota",
    "invalid_request",
    "too_large",
    "service_failed",
  ] as const) {
    expect(
      classifyTranslationFailure({ kind: "provider", providerKind }),
    ).toEqual({ kind: "block", failureKind: "model_error" });
  }
  expect(classifyTranslationFailure({ kind: "unparseable_output" })).toEqual({
    kind: "block",
    failureKind: "model_error",
  });
});

it("AC-06 keeps budget_exhausted off failureKind", () => {
  const classified = classifyTranslationFailure({ kind: "budget_exhausted" });
  expect(classified).toEqual({ kind: "budget_exhausted" });
  expect(classified).not.toHaveProperty("failureKind");
});

it("does not invent a fourth block failure kind for consent or cancel", () => {
  expect(classifyTranslationFailure({ kind: "consent_required" })).toEqual({
    kind: "consent_required",
  });
  expect(classifyTranslationFailure({ kind: "cancelled" })).toEqual({
    kind: "cancelled",
  });
});
