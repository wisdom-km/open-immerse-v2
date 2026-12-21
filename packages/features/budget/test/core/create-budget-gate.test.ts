import { parseJobId, type JobId, type ReserveRequest } from "@oi/contracts";
import { expect, it } from "vitest";

import {
  createBudgetGate,
  createRelease,
  createReserve,
  createSettle,
  createSetBudgetLimits,
  createSummarizeUsage,
} from "../../src/index.js";
import { defaultBudgetLimits } from "../../src/pure.js";
import { createMemoryLedgerStore } from "../../src/testing/memory-ledger-store.js";

const NOW = Date.parse("2026-12-20T12:00:00.000Z");

function jobId(value: string): JobId {
  const parsed = parseJobId(value);
  if (!parsed.ok) {
    throw new Error(parsed.error.code);
  }
  return parsed.value;
}

function ids() {
  const state = { n: 0 };
  return {
    nextReservationId() {
      state.n += 1;
      return `res-${String(state.n)}`;
    },
  };
}

function setup() {
  const store = createMemoryLedgerStore();
  const clock = { nowMs: () => NOW };
  createSetBudgetLimits({ store })({
    limits: {
      ...defaultBudgetLimits(),
      totalAmount: 20,
      windows: { document: 2, day: 20, month: 20 },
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
  const release = createRelease({ store, clock });
  return {
    store,
    gate: createBudgetGate({ reserve, settle, release }),
    summarize: createSummarizeUsage({ store }),
  };
}

function paid(job: string, documentId?: string | null): ReserveRequest {
  const request: ReserveRequest = {
    vendorId: "openai",
    capability: "translation",
    jobId: jobId(job),
    requests: 1,
    pages: 0,
    tokens: 0,
  };
  if (documentId === undefined) {
    return request;
  }
  return { ...request, documentId };
}

function documentTotal(
  summarize: ReturnType<typeof setup>["summarize"],
  documentId: string,
) {
  return summarize({
    window: "document",
    nowMs: NOW,
    documentId,
    vendorId: null,
    capability: null,
  }).amount;
}

it("AC-06 stores documentId from BudgetGate.reserve", async () => {
  const budget = setup();
  const reserved = await budget.gate.reserve(paid("job-1", "doc-a"));
  expect(reserved.ok).toBe(true);
  expect(budget.store.listEntries()[0]?.documentId).toBe("doc-a");
  expect(documentTotal(budget.summarize, "doc-a")).toBe(2);
});

it("stores null when BudgetGate.reserve receives documentId null", async () => {
  const budget = setup();
  const reserved = await budget.gate.reserve(paid("job-1", null));
  expect(reserved.ok).toBe(true);
  expect(budget.store.listEntries()[0]?.documentId).toBeNull();
});

it("stores null when BudgetGate.reserve omits documentId", async () => {
  const budget = setup();
  const reserved = await budget.gate.reserve(paid("job-1"));
  expect(reserved.ok).toBe(true);
  expect(budget.store.listEntries()[0]?.documentId).toBeNull();
});

it("keeps an empty or blank documentId instead of normalizing it to null", async () => {
  const budget = setup();
  const empty = await budget.gate.reserve(paid("job-empty", ""));
  const blank = await budget.gate.reserve(paid("job-blank", "   "));
  expect(empty.ok).toBe(true);
  expect(blank.ok).toBe(true);
  expect(budget.store.listEntries().map((entry) => entry.documentId)).toEqual([
    "",
    "   ",
  ]);
});

it("refuses the same document after reserved plus settled reaches the document cap", async () => {
  const budget = setup();
  const first = await budget.gate.reserve(paid("job-1", "doc-a"));
  expect(first.ok).toBe(true);
  if (!first.ok) {
    return;
  }
  await budget.gate.settle(first.value.id, {
    requests: 1,
    pages: 0,
    tokens: 0,
  });
  expect(documentTotal(budget.summarize, "doc-a")).toBe(2);
  const blocked = await budget.gate.reserve(paid("job-2", "doc-a"));
  expect(blocked).toEqual({
    ok: false,
    error: {
      code: "budget_exhausted",
      account: { vendorId: "openai", capability: "translation" },
      limitKind: "amount",
    },
  });
});

it("does not refuse another document when one document reaches its cap", async () => {
  const budget = setup();
  const first = await budget.gate.reserve(paid("job-1", "doc-a"));
  expect(first.ok).toBe(true);
  if (!first.ok) {
    return;
  }
  await budget.gate.settle(first.value.id, {
    requests: 1,
    pages: 0,
    tokens: 0,
  });
  const other = await budget.gate.reserve(paid("job-2", "doc-b"));
  expect(other.ok).toBe(true);
  expect(documentTotal(budget.summarize, "doc-a")).toBe(2);
  expect(documentTotal(budget.summarize, "doc-b")).toBe(2);
});

it("does not apply the document cap when documentId is omitted or null", async () => {
  const store = createMemoryLedgerStore();
  const clock = { nowMs: () => NOW };
  createSetBudgetLimits({ store })({
    limits: {
      ...defaultBudgetLimits(),
      totalAmount: 20,
      windows: { document: 1, day: 20, month: 20 },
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
  const gate = createBudgetGate({
    reserve: createReserve({ store, clock, ids: ids() }),
    settle: createSettle({ store, clock }),
    release: createRelease({ store, clock }),
  });
  const omitted = await gate.reserve(paid("job-omit"));
  const withNull = await gate.reserve(paid("job-null", null));
  expect(omitted.ok).toBe(true);
  expect(withNull.ok).toBe(true);
  expect(store.listEntries()).toHaveLength(2);
});

it("releases a document reservation so the document amount no longer counts", async () => {
  const budget = setup();
  const reserved = await budget.gate.reserve(paid("job-1", "doc-a"));
  expect(reserved.ok).toBe(true);
  if (!reserved.ok) {
    return;
  }
  expect(documentTotal(budget.summarize, "doc-a")).toBe(2);
  await budget.gate.release(reserved.value.id);
  expect(documentTotal(budget.summarize, "doc-a")).toBe(0);
  const next = await budget.gate.reserve(paid("job-2", "doc-a"));
  expect(next.ok).toBe(true);
});
