import type { BudgetRefusal } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import {
  checkBudget,
  isBudgetRefusal,
  type CheckBudgetAllowed,
  type CheckBudgetRequest,
} from "../../domain/check-budget.js";

import type { BudgetClock } from "../budget-ids.js";
import type { LedgerStore } from "../ports/ledger-store.js";

export type CheckBudgetDeps = {
  readonly store: LedgerStore;
  readonly clock: BudgetClock;
};

export type CheckBudget = (
  request: CheckBudgetRequest,
) => Result<CheckBudgetAllowed, BudgetRefusal>;

export function createCheckBudget(deps: CheckBudgetDeps): CheckBudget {
  return (request) => runCheck(deps, request);
}

function runCheck(
  deps: CheckBudgetDeps,
  request: CheckBudgetRequest,
): Result<CheckBudgetAllowed, BudgetRefusal> {
  const result = checkBudget(
    {
      limits: deps.store.loadLimits(),
      prices: deps.store.loadPrices(),
      entries: deps.store.listEntries(),
      nowMs: deps.clock.nowMs(),
    },
    request,
  );
  if (isBudgetRefusal(result)) {
    return { ok: false, error: result };
  }
  return { ok: true, value: result };
}
