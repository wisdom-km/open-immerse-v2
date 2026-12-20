import type { BudgetRefusal, Reservation } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import {
  checkBudget,
  isBudgetRefusal,
  type CheckBudgetRequest,
} from "../../domain/check-budget.js";
import {
  findOpenReservation,
  type LedgerEntry,
} from "../../domain/budget-ledger.js";
import { estimateAmount, findUnitPrice } from "../../domain/price-book.js";

import type { BudgetClock, BudgetIds } from "../budget-ids.js";
import type { LedgerStore } from "../ports/ledger-store.js";

export type ReserveInput = CheckBudgetRequest &
  Readonly<{
    jobId: string;
  }>;

export type ReserveDeps = {
  readonly store: LedgerStore;
  readonly clock: BudgetClock;
  readonly ids: BudgetIds;
};

export type Reserve = (
  request: ReserveInput,
) => Result<Reservation, BudgetRefusal>;

export function createReserve(deps: ReserveDeps): Reserve {
  return (request) => deps.store.transaction(() => reserveOnce(deps, request));
}

function reserveOnce(
  deps: ReserveDeps,
  request: ReserveInput,
): Result<Reservation, BudgetRefusal> {
  const existing = findOpenReservation(
    deps.store.listEntries(),
    request.vendorId,
    request.capability,
    request.jobId,
  );
  if (existing !== undefined) {
    return { ok: true, value: { id: existing.id as Reservation["id"] } };
  }
  const snapshot = {
    limits: deps.store.loadLimits(),
    prices: deps.store.loadPrices(),
    entries: deps.store.listEntries(),
    nowMs: deps.clock.nowMs(),
  };
  const decision = checkBudget(snapshot, request);
  if (isBudgetRefusal(decision)) {
    return { ok: false, error: decision };
  }
  const entry = newReservation(deps, request, snapshot.prices);
  deps.store.upsertEntry(entry);
  return { ok: true, value: { id: entry.id as Reservation["id"] } };
}

function newReservation(
  deps: ReserveDeps,
  request: ReserveInput,
  prices: ReturnType<LedgerStore["loadPrices"]>,
): LedgerEntry {
  const usage = {
    requests: request.requests,
    pages: request.pages,
    tokens: request.tokens,
  };
  return {
    id: deps.ids.nextReservationId(),
    vendorId: request.vendorId,
    capability: request.capability,
    jobId: request.jobId,
    documentId: request.documentId,
    status: "reserved",
    reserved: usage,
    reservedAmount: estimateAmount(
      findUnitPrice(prices, request.vendorId, request.capability),
      usage,
    ),
    settled: null,
    settledAmount: null,
    createdAtMs: deps.clock.nowMs(),
    closedAtMs: null,
  };
}
