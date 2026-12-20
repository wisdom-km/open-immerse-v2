import type { UsageTotals } from "../../domain/budget-ledger.js";
import {
  summarizeUsage,
  type UsageSummaryQuery,
} from "../../domain/usage-stats.js";

import type { LedgerStore } from "../ports/ledger-store.js";

export type SummarizeUsageDeps = {
  readonly store: LedgerStore;
};

export type SummarizeUsage = (query: UsageSummaryQuery) => UsageTotals;

export function createSummarizeUsage(deps: SummarizeUsageDeps): SummarizeUsage {
  return (query) => summarizeUsage(deps.store.listEntries(), query);
}
