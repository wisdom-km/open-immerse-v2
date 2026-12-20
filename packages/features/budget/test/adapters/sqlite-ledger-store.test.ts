import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  budgetMigrationsDirectory,
  createBudgetMain,
} from "../../src/adapters/budget-main.js";
import { createSqliteLedgerStore } from "../../src/adapters/sqlite-ledger-store.js";
import { defaultBudgetLimits } from "../../src/pure.js";

const CLOCK = { nowMs: () => Date.parse("2026-12-20T12:00:00.000Z") };

it("replays the budget migration and keeps a settled entry after reopen", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-"));
  try {
    const first = openBudget(root);
    const main = createBudgetMain(first, CLOCK, {
      nextReservationId: () => "res-1",
    });
    main.setBudgetLimits({
      limits: { ...defaultBudgetLimits(), totalAmount: 10 },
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
    const reserved = main.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: "job-1",
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(reserved.ok).toBe(true);
    if (reserved.ok) {
      main.settle(reserved.value.id, { requests: 1, pages: 0, tokens: 0 });
    }
    first.close();

    const second = openBudget(root);
    const store = createSqliteLedgerStore(second);
    expect(store.loadLimits().totalAmount).toBe(10);
    expect(store.listEntries()).toHaveLength(1);
    expect(store.listEntries()[0]?.status).toBe("settled");
    expect(store.listEntries()[0]?.settledAmount).toBe(2);
    second.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("refuses reserve when a used unit price is missing and no count cap is set", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-"));
  try {
    const storage = openBudget(root);
    const main = createBudgetMain(storage, CLOCK, sequentialIds());
    main.setBudgetLimits({
      limits: {
        ...defaultBudgetLimits(),
        windows: { document: null, day: null, month: 1 },
      },
      prices: [
        {
          vendorId: "openai",
          capability: "translation",
          perRequest: 1,
          perPage: null,
          perToken: null,
        },
      ],
    });
    const reserved = main.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: "job-1",
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 100000,
    });
    expect(reserved).toEqual({
      ok: false,
      error: {
        code: "budget_cap_unset",
        account: { vendorId: "openai", capability: "translation" },
      },
    });
    expect(main.store.listEntries()).toHaveLength(0);
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("refuses reserve when a request cap does not cover unpriced tokens", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-"));
  try {
    const storage = openBudget(root);
    const main = createBudgetMain(storage, CLOCK, sequentialIds());
    main.setBudgetLimits({
      limits: {
        ...defaultBudgetLimits(),
        accounts: [
          {
            vendorId: "openai",
            capability: "translation",
            caps: {
              amount: null,
              requests: 5,
              pages: null,
              tokens: null,
              windows: { document: null, day: null, month: null },
            },
          },
        ],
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
    const reserved = main.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: "job-1",
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 100000,
    });
    expect(reserved).toEqual({
      ok: false,
      error: {
        code: "budget_cap_unset",
        account: { vendorId: "openai", capability: "translation" },
      },
    });
    expect(main.store.listEntries()).toHaveLength(0);
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("keeps the reserved amount after settle reports unpriced tokens", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-"));
  try {
    const storage = openBudget(root);
    const main = createBudgetMain(storage, CLOCK, sequentialIds());
    main.setBudgetLimits({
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
    const first = main.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: "job-1",
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      storage.close();
      return;
    }
    main.settle(first.value.id, { requests: 1, pages: 0, tokens: 50 });
    expect(main.store.listEntries()[0]?.settledAmount).toBe(2);
    const second = main.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: "job-2",
      documentId: "doc-b",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(second).toEqual({
      ok: false,
      error: {
        code: "budget_exhausted",
        account: { vendorId: "openai", capability: "translation" },
        limitKind: "amount",
      },
    });
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("serializes two reservations so the second sees the first one's hold", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-"));
  try {
    const storage = openBudget(root);
    const ids = sequentialIds();
    const main = createBudgetMain(storage, CLOCK, ids);
    main.setBudgetLimits({
      limits: { ...defaultBudgetLimits(), totalAmount: 2 },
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
    const first = main.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: "job-1",
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    const second = main.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: "job-2",
      documentId: "doc-b",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function sequentialIds() {
  const state = { n: 0 };
  return {
    nextReservationId() {
      state.n += 1;
      return `res-${String(state.n)}`;
    },
  };
}

function openBudget(root: string): AppStorage {
  const migrations = readSliceMigrations("budget", budgetMigrationsDirectory());
  if (!migrations.ok) {
    throw new Error(migrations.error.code);
  }
  const opened = openAppStorage({
    dataRoot: root,
    clock: CLOCK,
    migrations: migrations.value,
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}
