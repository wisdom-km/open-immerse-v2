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
};

export function createFakeBudgetGate(options?: {
  refuse?: BudgetRefusal;
}): FakeBudgetGate {
  const reserves: ReserveRequest[] = [];
  const settled: Array<{ id: string; usage: UsageReport }> = [];
  const released: string[] = [];
  const state = { n: 0 };
  return {
    reserves,
    settled,
    released,
    reserve(req) {
      reserves.push(req);
      if (options?.refuse !== undefined) {
        return Promise.resolve({ ok: false, error: options.refuse });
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
}

function reservation(id: string): Reservation {
  const parsed = parseReservationId(id);
  if (!parsed.ok) {
    throw new Error("reservation");
  }
  return { id: parsed.value };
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
