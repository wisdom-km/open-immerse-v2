import type {
  BudgetAccount,
  BudgetLimitKind,
  BudgetRefusal,
  UsageAmount,
} from "@oi/contracts";

import type { LedgerEntry } from "./budget-ledger.js";
import {
  findAccountCaps,
  type AccountCaps,
  type BudgetLimits,
  type CapValue,
} from "./budget-limits.js";
import {
  PLACEHOLDER_DAY_REQUESTS,
  PLACEHOLDER_DOCUMENT_PAGES,
  PLACEHOLDER_HOUR_REQUESTS,
} from "./default-caps.js";
import {
  estimateAmount,
  findUnitPrice,
  type BillableUsage,
  type PriceBook,
  type UnitPrice,
} from "./price-book.js";
import { summarizeUsage } from "./usage-stats.js";

export type CheckBudgetRequest = Readonly<{
  vendorId: string;
  capability: string;
  documentId: string | null;
  requests: number;
  pages: number;
  tokens: number;
}>;

export type CheckBudgetAllowed = Readonly<{
  allowed: true;
  estimatedAmount: UsageAmount;
}>;

export type CheckBudgetResult = CheckBudgetAllowed | BudgetRefusal;

export type CheckBudgetSnapshot = Readonly<{
  limits: BudgetLimits;
  prices: PriceBook;
  entries: readonly LedgerEntry[];
  nowMs: number;
}>;

export function checkBudget(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
): CheckBudgetResult {
  const usage = requestUsage(request);
  const price = findUnitPrice(
    snapshot.prices,
    request.vendorId,
    request.capability,
  );
  const estimatedAmount = estimateAmount(price, usage);
  if (snapshot.limits.mode === "unlimited") {
    return { allowed: true, estimatedAmount };
  }
  const caps = findAccountCaps(
    snapshot.limits,
    request.vendorId,
    request.capability,
  );
  if (
    estimatedAmount === "unknown" &&
    !unpricedUsageCovered(price, usage, caps, snapshot.limits)
  ) {
    return capUnset(request);
  }
  const placeholderRefusal = placeholderCountExceeded(snapshot, request, usage);
  if (placeholderRefusal !== undefined) {
    return placeholderRefusal;
  }
  const refusal = firstExceeded(
    snapshot,
    request,
    caps,
    usage,
    estimatedAmount,
  );
  if (refusal !== undefined) {
    return refusal;
  }
  return { allowed: true, estimatedAmount };
}

export function isBudgetRefusal(
  result: CheckBudgetResult,
): result is BudgetRefusal {
  return "code" in result;
}

function requestUsage(request: CheckBudgetRequest): BillableUsage {
  return {
    requests: request.requests,
    pages: request.pages,
    tokens: request.tokens,
  };
}

function unpricedUsageCovered(
  price: UnitPrice | undefined,
  usage: BillableUsage,
  caps: AccountCaps,
  limits: BudgetLimits,
): boolean {
  const placeholders = placeholderCountsActive(limits);
  return (
    dimensionCovered(
      usage.requests,
      price?.perRequest ?? null,
      placeholders ? PLACEHOLDER_DAY_REQUESTS : caps.requests,
    ) &&
    dimensionCovered(
      usage.pages,
      price?.perPage ?? null,
      placeholders ? PLACEHOLDER_DOCUMENT_PAGES : caps.pages,
    ) &&
    dimensionCovered(usage.tokens, price?.perToken ?? null, caps.tokens)
  );
}

function placeholderCountsActive(limits: BudgetLimits): boolean {
  return limits.placeholderCounts === true;
}

function placeholderCountExceeded(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
  usage: BillableUsage,
): BudgetRefusal | undefined {
  if (!placeholderCountsActive(snapshot.limits)) {
    return undefined;
  }
  if (
    wouldExceed(
      windowRequests(snapshot, request, "hour"),
      usage.requests,
      PLACEHOLDER_HOUR_REQUESTS,
    )
  ) {
    return exhausted(request, "requests");
  }
  if (
    wouldExceed(
      windowRequests(snapshot, request, "day"),
      usage.requests,
      PLACEHOLDER_DAY_REQUESTS,
    )
  ) {
    return exhausted(request, "requests");
  }
  if (
    request.documentId !== null &&
    wouldExceed(
      documentPages(snapshot, request),
      usage.pages,
      PLACEHOLDER_DOCUMENT_PAGES,
    )
  ) {
    return exhausted(request, "pages");
  }
  return undefined;
}

function windowRequests(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
  window: "hour" | "day",
): number {
  return summarizeUsage(snapshot.entries, {
    window,
    nowMs: snapshot.nowMs,
    documentId: null,
    vendorId: request.vendorId,
    capability: request.capability,
  }).requests;
}

function documentPages(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
): number {
  if (request.documentId === null) {
    return 0;
  }
  return summarizeUsage(snapshot.entries, {
    window: "document",
    nowMs: snapshot.nowMs,
    documentId: request.documentId,
    vendorId: null,
    capability: null,
  }).pages;
}

function dimensionCovered(
  quantity: number,
  unit: number | null,
  cap: CapValue,
): boolean {
  if (quantity === 0 || unit !== null) {
    return true;
  }
  return cap !== null;
}

function firstExceeded(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
  caps: AccountCaps,
  usage: BillableUsage,
  estimatedAmount: UsageAmount,
): BudgetRefusal | undefined {
  const account = accountTotals(snapshot, request, null);
  const countRefusal = countExceeded(request, caps, account, usage);
  if (countRefusal !== undefined) {
    return countRefusal;
  }
  if (estimatedAmount === "unknown") {
    return undefined;
  }
  return amountExceeded(snapshot, request, caps, estimatedAmount);
}

function countExceeded(
  request: CheckBudgetRequest,
  caps: AccountCaps,
  totals: { requests: number; pages: number; tokens: number },
  usage: BillableUsage,
): BudgetRefusal | undefined {
  if (wouldExceed(totals.requests, usage.requests, caps.requests)) {
    return exhausted(request, "requests");
  }
  if (wouldExceed(totals.pages, usage.pages, caps.pages)) {
    return exhausted(request, "pages");
  }
  if (wouldExceed(totals.tokens, usage.tokens, caps.tokens)) {
    return exhausted(request, "tokens");
  }
  return undefined;
}

function amountExceeded(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
  caps: AccountCaps,
  estimatedAmount: number,
): BudgetRefusal | undefined {
  const checks: readonly {
    readonly cap: CapValue;
    readonly amount: number;
  }[] = [
    {
      cap: snapshot.limits.totalAmount,
      amount: globalAmount(snapshot),
    },
    {
      cap: caps.amount,
      amount: accountTotals(snapshot, request, null).amount,
    },
    {
      cap:
        request.documentId === null
          ? null
          : tighter(snapshot.limits.windows.document, caps.windows.document),
      amount: documentAmount(snapshot, request),
    },
    {
      cap: tighter(snapshot.limits.windows.day, caps.windows.day),
      amount: windowAmount(snapshot, request, "day"),
    },
    {
      cap: tighter(snapshot.limits.windows.month, caps.windows.month),
      amount: windowAmount(snapshot, request, "month"),
    },
  ];
  for (const check of checks) {
    if (wouldExceed(check.amount, estimatedAmount, check.cap)) {
      return exhausted(request, "amount");
    }
  }
  return undefined;
}

function accountTotals(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
  documentId: string | null,
) {
  return summarizeUsage(snapshot.entries, {
    window: documentId === null ? "all" : "document",
    nowMs: snapshot.nowMs,
    documentId,
    vendorId: request.vendorId,
    capability: request.capability,
  });
}

function globalAmount(snapshot: CheckBudgetSnapshot): number {
  return summarizeUsage(snapshot.entries, {
    window: "all",
    nowMs: snapshot.nowMs,
    documentId: null,
    vendorId: null,
    capability: null,
  }).amount;
}

function documentAmount(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
): number {
  if (request.documentId === null) {
    return 0;
  }
  return summarizeUsage(snapshot.entries, {
    window: "document",
    nowMs: snapshot.nowMs,
    documentId: request.documentId,
    vendorId: null,
    capability: null,
  }).amount;
}

function windowAmount(
  snapshot: CheckBudgetSnapshot,
  request: CheckBudgetRequest,
  window: "day" | "month",
): number {
  return summarizeUsage(snapshot.entries, {
    window,
    nowMs: snapshot.nowMs,
    documentId: null,
    vendorId: request.vendorId,
    capability: request.capability,
  }).amount;
}

function tighter(left: CapValue, right: CapValue): CapValue {
  if (left === null) {
    return right;
  }
  if (right === null) {
    return left;
  }
  return Math.min(left, right);
}

function wouldExceed(
  committed: number,
  estimate: number,
  cap: CapValue,
): boolean {
  if (cap === null) {
    return false;
  }
  return committed >= cap || committed + estimate > cap;
}

function exhausted(
  request: CheckBudgetRequest,
  limitKind: BudgetLimitKind,
): BudgetRefusal {
  return {
    code: "budget_exhausted",
    account: accountOf(request),
    limitKind,
  };
}

function capUnset(request: CheckBudgetRequest): BudgetRefusal {
  return { code: "budget_cap_unset", account: accountOf(request) };
}

function accountOf(request: CheckBudgetRequest): BudgetAccount {
  return { vendorId: request.vendorId, capability: request.capability };
}
