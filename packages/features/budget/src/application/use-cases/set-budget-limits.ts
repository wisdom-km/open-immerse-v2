import type { BudgetLimits } from "../../domain/budget-limits.js";
import type { PriceBook } from "../../domain/price-book.js";

import type { LedgerStore } from "../ports/ledger-store.js";

export type SetBudgetLimitsInput = Readonly<{
  limits: BudgetLimits;
  prices: PriceBook;
}>;

export type SetBudgetLimitsDeps = {
  readonly store: LedgerStore;
};

export type SetBudgetLimits = (input: SetBudgetLimitsInput) => BudgetLimits;

export function createSetBudgetLimits(
  deps: SetBudgetLimitsDeps,
): SetBudgetLimits {
  return (input) => {
    deps.store.transaction(() => {
      deps.store.saveLimits(input.limits);
      deps.store.savePrices(input.prices);
    });
    return deps.store.loadLimits();
  };
}
