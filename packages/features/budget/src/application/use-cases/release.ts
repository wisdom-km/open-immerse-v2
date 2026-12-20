import { releaseEntry } from "../../domain/budget-ledger.js";

import type { BudgetClock } from "../budget-ids.js";
import type { LedgerStore } from "../ports/ledger-store.js";

export type ReleaseDeps = {
  readonly store: LedgerStore;
  readonly clock: BudgetClock;
};

export type Release = (id: string) => void;

export function createRelease(deps: ReleaseDeps): Release {
  return (id) => {
    deps.store.transaction(() => {
      releaseOnce(deps, id);
    });
  };
}

function releaseOnce(deps: ReleaseDeps, id: string): void {
  const entry = deps.store.findEntry(id);
  if (entry === undefined) {
    return;
  }
  deps.store.upsertEntry(releaseEntry(entry, deps.clock.nowMs()));
}
