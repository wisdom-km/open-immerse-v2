import {
  addCommitted,
  ZERO_TOTALS,
  type LedgerEntry,
  type UsageTotals,
} from "./budget-ledger.js";
import { inWindow, type TimeWindow } from "./window.js";

export type UsageSummaryQuery = Readonly<{
  window: TimeWindow;
  nowMs: number;
  documentId: string | null;
  vendorId: string | null;
  capability: string | null;
}>;

export function summarizeUsage(
  entries: readonly LedgerEntry[],
  query: UsageSummaryQuery,
): UsageTotals {
  return entries.reduce((totals, entry) => {
    if (!matchesQuery(entry, query)) {
      return totals;
    }
    return addCommitted(totals, entry);
  }, ZERO_TOTALS);
}

function matchesQuery(entry: LedgerEntry, query: UsageSummaryQuery): boolean {
  if (!inWindow(entry.createdAtMs, query.window, query.nowMs)) {
    return false;
  }
  if (query.window === "document" && entry.documentId !== query.documentId) {
    return false;
  }
  if (query.vendorId !== null && entry.vendorId !== query.vendorId) {
    return false;
  }
  if (query.capability !== null && entry.capability !== query.capability) {
    return false;
  }
  return true;
}
