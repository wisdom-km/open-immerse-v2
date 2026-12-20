import type {
  BudgetGate,
  ReservationId,
  ReserveRequest,
  UsageReport,
} from "@oi/contracts";

import type { Release } from "./use-cases/release.js";
import type { Reserve } from "./use-cases/reserve.js";
import type { Settle } from "./use-cases/settle.js";

export type BudgetGateDeps = {
  readonly reserve: Reserve;
  readonly settle: Settle;
  readonly release: Release;
};

export function createBudgetGate(deps: BudgetGateDeps): BudgetGate {
  return {
    reserve(req: ReserveRequest) {
      return Promise.resolve(
        deps.reserve({
          vendorId: req.vendorId,
          capability: req.capability,
          jobId: req.jobId,
          documentId: req.documentId ?? null,
          requests: req.requests,
          pages: req.pages,
          tokens: req.tokens,
        }),
      );
    },
    settle(id: ReservationId, usage: UsageReport) {
      deps.settle(id, usage);
      return Promise.resolve();
    },
    release(id: ReservationId) {
      deps.release(id);
      return Promise.resolve();
    },
  };
}
