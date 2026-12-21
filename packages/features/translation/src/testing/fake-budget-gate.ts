import type {
  BudgetGate,
  BudgetRefusal,
  Reservation,
  ReserveRequest,
  UsageReport,
} from "@oi/contracts";
import { parseReservationId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

export type FakeBudgetGate = BudgetGate & {
  reserves: ReserveRequest[];
  settled: Array<{ id: string; usage: UsageReport }>;
  released: string[];
  refuseNext: boolean;
};

export function createFakeBudgetGate(options?: {
  refuse?: BudgetRefusal;
}): FakeBudgetGate {
  const reserves: ReserveRequest[] = [];
  const settled: Array<{ id: string; usage: UsageReport }> = [];
  const released: string[] = [];
  const state = { n: 0, refuseNext: options?.refuse !== undefined };
  const gate: FakeBudgetGate = {
    reserves,
    settled,
    released,
    get refuseNext() {
      return state.refuseNext;
    },
    set refuseNext(value: boolean) {
      state.refuseNext = value;
    },
    reserve(req) {
      reserves.push(req);
      if (state.refuseNext || options?.refuse !== undefined) {
        return Promise.resolve({
          ok: false,
          error: options?.refuse ?? refusingBudget(),
        });
      }
      state.n += 1;
      return Promise.resolve({
        ok: true,
        value: reservation(`res-${String(state.n)}`),
      });
    },
    settle(id, usage) {
      settled.push({ id, usage });
      return Promise.resolve();
    },
    release(id) {
      released.push(id);
      return Promise.resolve();
    },
  };
  return gate;
}

function reservation(id: string): Reservation {
  const parsed = parseReservationId(id);
  if (!parsed.ok) {
    throw new Error("reservation");
  }
  return { id: parsed.value };
}

/** 模拟真实账本：同一 (vendor, capability, jobId) 复用未关闭预留。 */
export function createDedupingBudgetGate(): FakeBudgetGate {
  const reserves: ReserveRequest[] = [];
  const settled: Array<{ id: string; usage: UsageReport }> = [];
  const released: string[] = [];
  const open = new Map<string, Reservation>();
  const state = { n: 0 };
  return {
    reserves,
    settled,
    released,
    refuseNext: false,
    reserve(req) {
      reserves.push(req);
      const key = `${req.vendorId}\0${req.capability}\0${req.jobId}`;
      const existing = open.get(key);
      if (existing !== undefined) {
        return Promise.resolve({ ok: true, value: existing });
      }
      state.n += 1;
      const created = reservation(`res-${String(state.n)}`);
      open.set(key, created);
      return Promise.resolve({ ok: true, value: created });
    },
    settle(id, usage) {
      settled.push({ id, usage });
      closeOpen(open, id);
      return Promise.resolve();
    },
    release(id) {
      released.push(id);
      closeOpen(open, id);
      return Promise.resolve();
    },
  };
}

function closeOpen(open: Map<string, Reservation>, id: string): void {
  for (const [key, value] of open) {
    if (value.id === id) {
      open.delete(key);
    }
  }
}

export function refusingBudget(
  code: BudgetRefusal["code"] = "budget_exhausted",
): BudgetRefusal {
  if (code === "budget_cap_unset") {
    return {
      code,
      account: { vendorId: "openai", capability: "translation" },
    };
  }
  return {
    code: "budget_exhausted",
    account: { vendorId: "openai", capability: "translation" },
    limitKind: "requests",
  };
}

export type { Result };
