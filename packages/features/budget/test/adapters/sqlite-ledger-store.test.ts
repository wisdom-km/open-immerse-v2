import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { parseJobId, type JobId } from "@oi/contracts";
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

it("allows the first unpriced reserve on a fresh database with placeholder caps", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-fresh-"));
  try {
    const storage = openBudget(root);
    const main = createBudgetMain(storage, CLOCK, sequentialIds());
    expect(
      storage.query("SELECT id FROM bud_limits WHERE id = 1"),
    ).toBeUndefined();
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
    storage.close();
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

it("persists gate documentId and document_amount through SQLite", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-"));
  try {
    const storage = openBudget(root);
    const main = createBudgetMain(storage, CLOCK, sequentialIds());
    main.setBudgetLimits({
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
    expect(
      storage.query("SELECT document_amount FROM bud_limits WHERE id = 1")
        ?.document_amount,
    ).toBe(2);

    const reserved = await main.gate.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: jobId("job-1"),
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(reserved.ok).toBe(true);
    if (!reserved.ok) {
      storage.close();
      return;
    }
    expect(
      storage.query("SELECT document_id FROM bud_entries WHERE id = ?", [
        reserved.value.id,
      ])?.document_id,
    ).toBe("doc-a");
    expect(main.store.listEntries()[0]?.documentId).toBe("doc-a");
    expect(
      main.summarizeUsage({
        window: "document",
        nowMs: CLOCK.nowMs(),
        documentId: "doc-a",
        vendorId: null,
        capability: null,
      }).amount,
    ).toBe(2);

    await main.gate.settle(reserved.value.id, {
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(
      storage.query(
        "SELECT document_id, status FROM bud_entries WHERE id = ?",
        [reserved.value.id],
      ),
    ).toEqual({ document_id: "doc-a", status: "settled" });

    const blocked = await main.gate.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: jobId("job-2"),
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(blocked.ok).toBe(false);

    const other = await main.gate.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: jobId("job-3"),
      documentId: "doc-b",
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(other.ok).toBe(true);
    expect(
      storage.query("SELECT document_id FROM bud_entries WHERE job_id = ?", [
        "job-3",
      ])?.document_id,
    ).toBe("doc-b");
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("stores null document_id when the gate omits documentId", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-budget-"));
  try {
    const storage = openBudget(root);
    const main = createBudgetMain(storage, CLOCK, sequentialIds());
    main.setBudgetLimits({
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
    const reserved = await main.gate.reserve({
      vendorId: "openai",
      capability: "translation",
      jobId: jobId("job-1"),
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    expect(reserved.ok).toBe(true);
    expect(
      storage.query("SELECT document_id FROM bud_entries WHERE job_id = ?", [
        "job-1",
      ])?.document_id,
    ).toBeNull();
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function jobId(value: string): JobId {
  const parsed = parseJobId(value);
  if (!parsed.ok) {
    throw new Error(parsed.error.code);
  }
  return parsed.value;
}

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
