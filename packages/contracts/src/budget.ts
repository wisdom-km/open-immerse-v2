import { Type, type Static } from "@sinclair/typebox";

import type { Result } from "./result.js";
import type { JobId, ReservationId } from "./ids.js";

const closed = { additionalProperties: false } as const;

export type BudgetAccount = Readonly<{
  vendorId: string;
  capability: string;
}>;

export const budgetAccountSchema = Type.Object(
  {
    vendorId: Type.String(),
    capability: Type.String(),
  },
  closed,
);

export type BudgetLimitKind = "amount" | "requests" | "pages" | "tokens";

export const budgetLimitKindSchema = Type.Union([
  Type.Literal("amount"),
  Type.Literal("requests"),
  Type.Literal("pages"),
  Type.Literal("tokens"),
]);

export type BudgetRefusal =
  | Readonly<{
      code: "budget_exhausted";
      account: BudgetAccount;
      limitKind: BudgetLimitKind;
    }>
  | Readonly<{
      code: "budget_cap_unset";
      account: BudgetAccount;
    }>;

export const budgetRefusalSchema = Type.Union([
  Type.Object(
    {
      code: Type.Literal("budget_exhausted"),
      account: budgetAccountSchema,
      limitKind: budgetLimitKindSchema,
    },
    closed,
  ),
  Type.Object(
    {
      code: Type.Literal("budget_cap_unset"),
      account: budgetAccountSchema,
    },
    closed,
  ),
]);

export const budgetStatusSchema = Type.Object(
  {
    mode: Type.Union([Type.Literal("limited"), Type.Literal("unlimited")]),
    exhausted: Type.Boolean(),
    refusal: Type.Union([budgetRefusalSchema, Type.Null()]),
  },
  closed,
);

export type UsageAmount = number | "unknown";

export type UsageReport = Readonly<{
  requests: UsageAmount;
  pages: UsageAmount;
  tokens: UsageAmount;
}>;

export const usageAmountSchema = Type.Union([
  Type.Number(),
  Type.Literal("unknown"),
]);

export const usageReportSchema = Type.Object(
  {
    requests: usageAmountSchema,
    pages: usageAmountSchema,
    tokens: usageAmountSchema,
  },
  closed,
);

export type BudgetEnvelope = Readonly<{
  maxRequests: number;
  maxTokens?: number;
}>;

export type ReserveRequest = Readonly<{
  vendorId: string;
  capability: string;
  jobId: JobId;
  /**
   * 单篇文档预算上限（PRD AC-06、ARCHITECTURE §7.8）。
   * 有值时预留计入该文档的金额窗口；省略或 `null` 时不按单篇窗口记账。
   * 可选，现有调用方不传该字段仍合法。
   */
  documentId?: string | null;
  requests: number;
  pages: number;
  tokens: number;
}>;

export type Reservation = Readonly<{
  id: ReservationId;
}>;

export interface BudgetGate {
  reserve(req: ReserveRequest): Promise<Result<Reservation, BudgetRefusal>>;
  settle(id: ReservationId, usage: UsageReport): Promise<void>;
  release(id: ReservationId): Promise<void>;
}

export type BudgetStatus = Static<typeof budgetStatusSchema>;
