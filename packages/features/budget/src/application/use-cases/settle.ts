import type { UsageAmount, UsageReport } from "@oi/contracts";

import { settleEntry } from "../../domain/budget-ledger.js";
import {
  estimateAmount,
  findUnitPrice,
  type BillableUsage,
} from "../../domain/price-book.js";

import type { BudgetClock } from "../budget-ids.js";
import type { LedgerStore } from "../ports/ledger-store.js";

export type SettleDeps = {
  readonly store: LedgerStore;
  readonly clock: BudgetClock;
};

export type Settle = (id: string, usage: UsageReport) => void;

export function createSettle(deps: SettleDeps): Settle {
  return (id, usage) => {
    deps.store.transaction(() => {
      settleOnce(deps, id, usage);
    });
  };
}

function settleOnce(deps: SettleDeps, id: string, usage: UsageReport): void {
  const entry = deps.store.findEntry(id);
  if (entry === undefined) {
    return;
  }
  const settled = reportedUsage(usage, entry.reserved);
  const amount = settledAmount(deps, entry.vendorId, entry.capability, settled);
  deps.store.upsertEntry(
    settleEntry(entry, settled, amount, deps.clock.nowMs()),
  );
}

function reportedUsage(
  usage: UsageReport,
  fallback: BillableUsage,
): BillableUsage {
  return {
    requests: knownOr(usage.requests, fallback.requests),
    pages: knownOr(usage.pages, fallback.pages),
    tokens: knownOr(usage.tokens, fallback.tokens),
  };
}

function knownOr(value: UsageAmount, fallback: number): number {
  return value === "unknown" ? fallback : value;
}

function settledAmount(
  deps: SettleDeps,
  vendorId: string,
  capability: string,
  usage: BillableUsage,
): UsageAmount {
  return estimateAmount(
    findUnitPrice(deps.store.loadPrices(), vendorId, capability),
    usage,
  );
}
