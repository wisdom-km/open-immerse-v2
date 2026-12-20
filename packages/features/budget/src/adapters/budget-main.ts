import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import type { AppStorage } from "@oi/platform-node";

import { createBudgetGate } from "../application/create-budget-gate.js";
import type { BudgetClock, BudgetIds } from "../application/budget-ids.js";
import { createCheckBudget } from "../application/use-cases/check-budget.js";
import { createGetBudgetStatus } from "../application/use-cases/get-budget-status.js";
import { createRelease } from "../application/use-cases/release.js";
import { createReserve } from "../application/use-cases/reserve.js";
import { createSetBudgetLimits } from "../application/use-cases/set-budget-limits.js";
import { createSettle } from "../application/use-cases/settle.js";
import { createSummarizeUsage } from "../application/use-cases/summarize-usage.js";
import { createSqliteLedgerStore } from "./sqlite-ledger-store.js";

export function budgetMigrationsDirectory(): string {
  return fileURLToPath(new URL("../../migrations", import.meta.url));
}

export function createBudgetMain(
  storage: AppStorage,
  clock: BudgetClock,
  ids: BudgetIds = { nextReservationId: () => randomUUID() },
) {
  const store = createSqliteLedgerStore(storage);
  const reserve = createReserve({ store, clock, ids });
  const settle = createSettle({ store, clock });
  const release = createRelease({ store, clock });
  return {
    store,
    checkBudget: createCheckBudget({ store, clock }),
    reserve,
    settle,
    release,
    getBudgetStatus: createGetBudgetStatus({ store, clock }),
    setBudgetLimits: createSetBudgetLimits({ store }),
    summarizeUsage: createSummarizeUsage({ store }),
    gate: createBudgetGate({ reserve, settle, release }),
  };
}
