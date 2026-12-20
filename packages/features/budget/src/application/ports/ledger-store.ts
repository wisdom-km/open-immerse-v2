import type { BudgetLimits } from "../../domain/budget-limits.js";
import type { LedgerEntry } from "../../domain/budget-ledger.js";
import type { PriceBook } from "../../domain/price-book.js";

export type LedgerStore = {
  loadLimits(): BudgetLimits;
  saveLimits(limits: BudgetLimits): void;
  loadPrices(): PriceBook;
  savePrices(prices: PriceBook): void;
  listEntries(): readonly LedgerEntry[];
  findEntry(id: string): LedgerEntry | undefined;
  upsertEntry(entry: LedgerEntry): void;
  transaction<T>(work: () => T): T;
};
