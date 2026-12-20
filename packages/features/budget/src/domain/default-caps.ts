import { UNSET_WINDOWS, type BudgetLimits } from "./budget-limits.js";

/**
 * 新安装默认受限预算。占位次数类上限的具体数字待 Wisdom 批准，
 * 这里不写入任何 N（ARCHITECTURE §7.8 第 4 条，RULES N-14）。
 */
export const PLACEHOLDER_CAPS_PENDING = true;

export function defaultBudgetLimits(): BudgetLimits {
  return {
    mode: "limited",
    totalAmount: null,
    windows: UNSET_WINDOWS,
    accounts: [],
  };
}
