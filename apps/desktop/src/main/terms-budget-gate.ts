import type { DesktopBudget } from "./budget-wiring.js";

type LoadedLimits = ReturnType<DesktopBudget["store"]["loadLimits"]>;
type TermsBudgetGate = DesktopBudget["gate"];

export function wrapTermsBudgetGate(budget: DesktopBudget): TermsBudgetGate {
  return {
    async reserve(request) {
      const first = await budget.gate.reserve(request);
      if (first.ok || first.error.code !== "budget_cap_unset") {
        return first;
      }
      if (!unsetLibrary(budget.store.loadLimits()) || request.tokens <= 0) {
        return first;
      }
      return budget.gate.reserve({ ...request, tokens: 0 });
    },
    settle(id, usage) {
      return budget.gate.settle(id, usage);
    },
    release(id) {
      return budget.gate.release(id);
    },
  };
}

export function unsetLibrary(limits: LoadedLimits): boolean {
  if (limits.placeholderCounts === true) {
    return true;
  }
  return (
    limits.mode === "limited" &&
    limits.totalAmount === null &&
    limits.windows.document === null &&
    limits.windows.day === null &&
    limits.windows.month === null &&
    limits.accounts.length === 0
  );
}
