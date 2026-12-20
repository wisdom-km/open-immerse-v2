import type { BudgetStatus } from "@oi/contracts";

import { checkBudget, isBudgetRefusal } from "../../domain/check-budget.js";

import type { BudgetClock } from "../budget-ids.js";
import type { LedgerStore } from "../ports/ledger-store.js";

export type GetBudgetStatusInput = Readonly<{
  vendorId: string;
  capability: string;
  documentId: string | null;
}>;

export type GetBudgetStatusDeps = {
  readonly store: LedgerStore;
  readonly clock: BudgetClock;
};

export type GetBudgetStatus = (input: GetBudgetStatusInput) => BudgetStatus;

export function createGetBudgetStatus(
  deps: GetBudgetStatusDeps,
): GetBudgetStatus {
  return (input) => readStatus(deps, input);
}

function readStatus(
  deps: GetBudgetStatusDeps,
  input: GetBudgetStatusInput,
): BudgetStatus {
  const limits = deps.store.loadLimits();
  const result = checkBudget(
    {
      limits,
      prices: deps.store.loadPrices(),
      entries: deps.store.listEntries(),
      nowMs: deps.clock.nowMs(),
    },
    {
      vendorId: input.vendorId,
      capability: input.capability,
      documentId: input.documentId,
      requests: 1,
      pages: 0,
      tokens: 0,
    },
  );
  if (!isBudgetRefusal(result)) {
    return { mode: limits.mode, exhausted: false, refusal: null };
  }
  return {
    mode: limits.mode,
    exhausted: result.code === "budget_exhausted",
    refusal: result,
  };
}
