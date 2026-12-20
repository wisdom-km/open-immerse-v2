import { defaultBudgetLimits } from "../domain/default-caps.js";
import type { BudgetLimits } from "../domain/budget-limits.js";
import type { LedgerEntry } from "../domain/budget-ledger.js";
import type { PriceBook } from "../domain/price-book.js";
import type { LedgerStore } from "../application/ports/ledger-store.js";

export function createMemoryLedgerStore(seed?: {
  readonly limits?: BudgetLimits;
  readonly prices?: PriceBook;
  readonly entries?: readonly LedgerEntry[];
}): LedgerStore {
  const state = {
    limits: seed?.limits ?? defaultBudgetLimits(),
    prices: seed?.prices ?? [],
    entries: [...(seed?.entries ?? [])],
  };
  return {
    loadLimits: () => state.limits,
    saveLimits: (limits) => {
      state.limits = limits;
    },
    loadPrices: () => state.prices,
    savePrices: (prices) => {
      state.prices = prices;
    },
    listEntries: () => state.entries,
    findEntry: (id) => state.entries.find((entry) => entry.id === id),
    upsertEntry: (entry) => {
      const index = state.entries.findIndex((row) => row.id === entry.id);
      if (index === -1) {
        state.entries.push(entry);
        return;
      }
      state.entries[index] = entry;
    },
    transaction: (work) => work(),
  };
}
