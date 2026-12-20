import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import {
  budgetRefusalSchema,
  budgetStatusSchema,
  type BudgetEnvelope,
  type BudgetGate,
  type BudgetRefusal,
  type BudgetStatus,
  type Reservation,
  type ReserveRequest,
  type UsageReport,
} from "../src/budget.js";
import type { JobId } from "../src/ids.js";
import type { ReserveRequest as ExportedReserveRequest } from "../src/index.js";
import type { Result } from "../src/result.js";

it("types reserve, settle, and release on BudgetGate", () => {
  expectTypeOf<BudgetGate["reserve"]>().returns.toEqualTypeOf<
    Promise<Result<Reservation, BudgetRefusal>>
  >();
  expectTypeOf<BudgetGate["settle"]>().returns.toEqualTypeOf<Promise<void>>();
  expectTypeOf<BudgetGate["release"]>().returns.toEqualTypeOf<Promise<void>>();
});

it("keeps unknown usage distinct from zero and requires every unit", () => {
  expectTypeOf<UsageReport["tokens"]>().toEqualTypeOf<number | "unknown">();
  expectTypeOf<UsageReport["pages"]>().toEqualTypeOf<number | "unknown">();
  expectTypeOf<UsageReport["requests"]>().toEqualTypeOf<number | "unknown">();
  expectTypeOf<"unknown">().not.toEqualTypeOf<0>();
  expectTypeOf<Omit<UsageReport, "tokens">>().not.toExtend<UsageReport>();
});

it("covers both budget refusal codes and leaves caps unset in the envelope", () => {
  expectTypeOf<
    Exclude<BudgetRefusal["code"], "budget_exhausted" | "budget_cap_unset">
  >().toBeNever();
  expectTypeOf<BudgetEnvelope["maxRequests"]>().toEqualTypeOf<number>();
  expectTypeOf<BudgetEnvelope["maxTokens"]>().toEqualTypeOf<
    number | undefined
  >();
});

const reserveBase = {
  vendorId: "openai",
  capability: "translation",
  jobId: "job-1" as JobId,
  requests: 1,
  pages: 0,
  tokens: 0,
} as const;

it("keeps ReserveRequest valid when documentId is omitted", () => {
  const request: ReserveRequest = reserveBase;
  expectTypeOf(request).toExtend<ReserveRequest>();
  expectTypeOf<ReserveRequest["documentId"]>().toEqualTypeOf<
    string | null | undefined
  >();
  expect("documentId" in request).toBe(false);
  expectTypeOf<Omit<ReserveRequest, "jobId">>().not.toExtend<ReserveRequest>();
});

it("accepts ReserveRequest when documentId is a string or null", () => {
  const withDocument: ReserveRequest = {
    ...reserveBase,
    documentId: "doc-a",
  };
  const withNull: ReserveRequest = {
    ...reserveBase,
    documentId: null,
  };
  expect(withDocument.documentId).toBe("doc-a");
  expect(withNull.documentId).toBeNull();
  expectTypeOf(withDocument.documentId).toEqualTypeOf<
    string | null | undefined
  >();
  expectTypeOf(withNull.documentId).toEqualTypeOf<string | null | undefined>();
});

it("re-exports ReserveRequest from the contracts package entry", () => {
  expectTypeOf<ExportedReserveRequest>().toEqualTypeOf<ReserveRequest>();
  expectTypeOf<BudgetGate["reserve"]>().parameters.toEqualTypeOf<
    [ReserveRequest]
  >();
});

it("accepts a budget_exhausted refusal and a matching status payload", () => {
  const refusal = {
    code: "budget_exhausted" as const,
    account: { vendorId: "openai", capability: "translation" },
    limitKind: "amount" as const,
  };
  expect(Value.Check(budgetRefusalSchema, refusal)).toBe(true);
  expect(
    Value.Check(budgetStatusSchema, {
      mode: "limited",
      exhausted: true,
      refusal,
    }),
  ).toBe(true);
  expectTypeOf<BudgetStatus["exhausted"]>().toEqualTypeOf<boolean>();
});
