import { readFileSync } from "node:fs";
import path from "node:path";

import {
  budgetMigrationsDirectory,
  createBudgetMain,
} from "@oi/feature-budget/main";
import {
  readSliceMigrations,
  type AppStorage,
  type MigrationSource,
} from "@oi/platform-node";

const BUDGET_TABLES = ["bud_limits", "bud_prices", "bud_entries"] as const;

export type DesktopBudget = ReturnType<typeof createBudgetMain>;

export function budgetMigrationSources(): readonly MigrationSource[] {
  const read = readSliceMigrations("budget", budgetMigrationsDirectory());
  return read.ok ? read.value : [];
}

export function createDesktopBudget(storage: AppStorage): DesktopBudget {
  applyBudgetMigrations(storage);
  return createBudgetMain(storage, { nowMs: () => Date.now() });
}

export function applyBudgetMigrations(storage: AppStorage): void {
  if (budgetTablesReady(storage)) {
    return;
  }
  const sql = readFileSync(
    path.join(budgetMigrationsDirectory(), "0001_bud_ledger.sql"),
    "utf8",
  );
  for (const statement of splitStatements(sql)) {
    storage.execute(statement);
  }
}

function budgetTablesReady(storage: AppStorage): boolean {
  const rows = storage.queryAll(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (?, ?, ?)",
    [...BUDGET_TABLES],
  );
  return rows.length === BUDGET_TABLES.length;
}

function splitStatements(sql: string): string[] {
  return sql
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}
