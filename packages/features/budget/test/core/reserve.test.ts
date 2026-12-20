import { expect, it } from "vitest";

import {
  createCheckBudget,
  createRelease,
  createReserve,
  createSettle,
  createSummarizeUsage,
  createSetBudgetLimits,
} from "../../src/index.js";
import { defaultBudgetLimits } from "../../src/pure.js";
import { createMemoryLedgerStore } from "../../src/testing/memory-ledger-store.js";

const NOW = Date.parse("2026-12-20T12:00:00.000Z");
const NEXT_DAY = Date.parse("2026-12-21T12:00:00.000Z");

function ids() {
  const state = { n: 0 };
  return {
    nextReservationId() {
      state.n += 1;
      return `res-${String(state.n)}`;
    },
  };
}

function setup(nowMs = NOW) {
  const store = createMemoryLedgerStore();
  const clock = { nowMs: () => nowMs };
  createSetBudgetLimits({ store })({
    limits: {
      ...defaultBudgetLimits(),
      totalAmount: 2,
      windows: { document: 2, day: 4, month: 10 },
    },
    prices: [
      {
        vendorId: "openai",
        capability: "translation",
        perRequest: 2,
        perPage: null,
        perToken: null,
      },
    ],
  });
  return {
    store,
    clock,
    reserve: createReserve({ store, clock, ids: ids() }),
    settle: createSettle({ store, clock }),
    release: createRelease({ store, clock }),
    check: createCheckBudget({ store, clock }),
    summarize: createSummarizeUsage({ store }),
  };
}

function paid(jobId: string, documentId: string) {
  return {
    vendorId: "openai",
    capability: "translation",
    jobId,
    documentId,
    requests: 1,
    pages: 0,
    tokens: 0,
  };
}

it("AC-06 refuses a new reservation after reserved plus settled reaches the cap", () => {
  const budget = setup();
  const first = budget.reserve(paid("job-1", "doc-a"));
  expect(first.ok).toBe(true);
  if (!first.ok) {
    return;
  }
  budget.settle(first.value.id, { requests: 1, pages: 0, tokens: 0 });
  const blocked = budget.reserve(paid("job-2", "doc-b"));
  expect(blocked).toEqual({
    ok: false,
    error: {
      code: "budget_exhausted",
      account: { vendorId: "openai", capability: "translation" },
      limitKind: "amount",
    },
  });
  expect(budget.store.listEntries()).toHaveLength(1);
});

it("keeps the reserved amount when settle reports unpriced tokens", () => {
  const store = createMemoryLedgerStore();
  const clock = { nowMs: () => NOW };
  createSetBudgetLimits({ store })({
    limits: { ...defaultBudgetLimits(), totalAmount: 3 },
    prices: [
      {
        vendorId: "openai",
        capability: "translation",
        perRequest: 2,
        perPage: null,
        perToken: null,
      },
    ],
  });
  const reserve = createReserve({ store, clock, ids: ids() });
  const settle = createSettle({ store, clock });
  const first = reserve(paid("job-1", "doc-a"));
  expect(first.ok).toBe(true);
  if (!first.ok) {
    return;
  }
  expect(store.listEntries()[0]?.reservedAmount).toBe(2);
  settle(first.value.id, { requests: 1, pages: 0, tokens: 50 });
  expect(store.listEntries()[0]?.settledAmount).toBe(2);
  expect(
    createSummarizeUsage({ store })({
      window: "all",
      nowMs: NOW,
      documentId: null,
      vendorId: null,
      capability: null,
    }).amount,
  ).toBe(2);
  const blocked = reserve(paid("job-2", "doc-b"));
  expect(blocked).toEqual({
    ok: false,
    error: {
      code: "budget_exhausted",
      account: { vendorId: "openai", capability: "translation" },
      limitKind: "amount",
    },
  });
});

it("returns the same reservation when the same job is reserved twice", () => {
  const budget = setup();
  const first = budget.reserve(paid("job-1", "doc-a"));
  const second = budget.reserve(paid("job-1", "doc-a"));
  expect(first).toEqual(second);
  expect(budget.store.listEntries()).toHaveLength(1);
});

it("does not double-count when settle and release are repeated", () => {
  const budget = setup();
  const reserved = budget.reserve(paid("job-1", "doc-a"));
  expect(reserved.ok).toBe(true);
  if (!reserved.ok) {
    return;
  }
  budget.settle(reserved.value.id, { requests: 1, pages: 0, tokens: 0 });
  budget.settle(reserved.value.id, { requests: 1, pages: 0, tokens: 0 });
  budget.release(reserved.value.id);
  const totals = budget.summarize({
    window: "all",
    nowMs: NOW,
    documentId: null,
    vendorId: null,
    capability: null,
  });
  expect(totals.amount).toBe(2);
  expect(totals.requests).toBe(1);
});

it("releases a reservation so the amount no longer counts toward the cap", () => {
  const budget = setup();
  const reserved = budget.reserve(paid("job-1", "doc-a"));
  expect(reserved.ok).toBe(true);
  if (!reserved.ok) {
    return;
  }
  budget.release(reserved.value.id);
  const next = budget.check({
    vendorId: "openai",
    capability: "translation",
    documentId: "doc-a",
    requests: 1,
    pages: 0,
    tokens: 0,
  });
  expect(next.ok).toBe(true);
});

it("counts only the current UTC day in the day window", () => {
  const store = createMemoryLedgerStore();
  const clock = {
    current: NOW,
    nowMs() {
      return this.current;
    },
  };
  createSetBudgetLimits({ store })({
    limits: {
      ...defaultBudgetLimits(),
      windows: { document: null, day: 2, month: null },
    },
    prices: [
      {
        vendorId: "openai",
        capability: "translation",
        perRequest: 2,
        perPage: null,
        perToken: null,
      },
    ],
  });
  const reserve = createReserve({ store, clock, ids: ids() });
  const settle = createSettle({ store, clock });
  const first = reserve(paid("job-1", "doc-a"));
  expect(first.ok).toBe(true);
  if (!first.ok) {
    return;
  }
  settle(first.value.id, { requests: 1, pages: 0, tokens: 0 });
  clock.current = NEXT_DAY;
  const nextDay = reserve(paid("job-2", "doc-a"));
  expect(nextDay.ok).toBe(true);
  const dayTotal = createSummarizeUsage({ store })({
    window: "day",
    nowMs: NEXT_DAY,
    documentId: null,
    vendorId: "openai",
    capability: "translation",
  });
  expect(dayTotal.amount).toBe(2);
});
