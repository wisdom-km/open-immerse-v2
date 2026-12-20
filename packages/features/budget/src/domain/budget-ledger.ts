import type { UsageAmount } from "@oi/contracts";

import type { BillableUsage } from "./price-book.js";

export type LedgerStatus = "reserved" | "settled" | "released";

export type LedgerEntry = Readonly<{
  id: string;
  vendorId: string;
  capability: string;
  jobId: string;
  documentId: string | null;
  status: LedgerStatus;
  reserved: BillableUsage;
  reservedAmount: UsageAmount;
  settled: BillableUsage | null;
  settledAmount: UsageAmount | null;
  createdAtMs: number;
  closedAtMs: number | null;
}>;

export type UsageTotals = Readonly<{
  requests: number;
  pages: number;
  tokens: number;
  amount: number;
  unknownAmountCount: number;
}>;

export const ZERO_TOTALS: UsageTotals = {
  requests: 0,
  pages: 0,
  tokens: 0,
  amount: 0,
  unknownAmountCount: 0,
};

export function committedUsage(entry: LedgerEntry): {
  readonly usage: BillableUsage;
  readonly amount: UsageAmount;
} | null {
  if (entry.status === "released") {
    return null;
  }
  if (entry.status === "settled" && entry.settled !== null) {
    return {
      usage: entry.settled,
      amount: entry.settledAmount ?? "unknown",
    };
  }
  return { usage: entry.reserved, amount: entry.reservedAmount };
}

export function addCommitted(
  totals: UsageTotals,
  entry: LedgerEntry,
): UsageTotals {
  const committed = committedUsage(entry);
  if (committed === null) {
    return totals;
  }
  const unknown = committed.amount === "unknown";
  return {
    requests: totals.requests + committed.usage.requests,
    pages: totals.pages + committed.usage.pages,
    tokens: totals.tokens + committed.usage.tokens,
    amount: unknown ? totals.amount : totals.amount + committed.amount,
    unknownAmountCount: unknown
      ? totals.unknownAmountCount + 1
      : totals.unknownAmountCount,
  };
}

export function settleEntry(
  entry: LedgerEntry,
  usage: BillableUsage,
  amount: UsageAmount,
  closedAtMs: number,
): LedgerEntry {
  if (entry.status !== "reserved") {
    return entry;
  }
  return {
    ...entry,
    status: "settled",
    settled: usage,
    settledAmount: keptSettledAmount(entry.reservedAmount, amount),
    closedAtMs,
  };
}

function keptSettledAmount(
  reservedAmount: UsageAmount,
  settledAmount: UsageAmount,
): UsageAmount {
  if (settledAmount === "unknown" && reservedAmount !== "unknown") {
    return reservedAmount;
  }
  return settledAmount;
}

export function releaseEntry(
  entry: LedgerEntry,
  closedAtMs: number,
): LedgerEntry {
  if (entry.status !== "reserved") {
    return entry;
  }
  return {
    ...entry,
    status: "released",
    closedAtMs,
  };
}

export function findOpenReservation(
  entries: readonly LedgerEntry[],
  vendorId: string,
  capability: string,
  jobId: string,
): LedgerEntry | undefined {
  return entries.find(
    (entry) =>
      entry.status === "reserved" &&
      entry.vendorId === vendorId &&
      entry.capability === capability &&
      entry.jobId === jobId,
  );
}
