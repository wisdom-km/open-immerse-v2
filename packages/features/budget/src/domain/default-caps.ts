import { UNSET_WINDOWS, type BudgetLimits } from "./budget-limits.js";

/**
 * 占位次数类上限已按 Wisdom 批准写入，不再处于待填状态。
 * 审批：Wisdom 2026-12-27 15:52 Asia/Shanghai t4220s23202。
 * 数值仍标「占位」，不是 M0 定标结果（ARCHITECTURE §7.8 第 4 条，RULES N-14）。
 */
export const PLACEHOLDER_CAPS_PENDING = false;

/** 占位：每小时 20 次。Wisdom 2026-12-27 15:52 Asia/Shanghai t4220s23202。 */
export const PLACEHOLDER_HOUR_REQUESTS = 20;

/** 占位：每日 100 次。Wisdom 2026-12-27 15:52 Asia/Shanghai t4220s23202。 */
export const PLACEHOLDER_DAY_REQUESTS = 100;

/** 占位：单篇 200 页。Wisdom 2026-12-27 15:52 Asia/Shanghai t4220s23202。 */
export const PLACEHOLDER_DOCUMENT_PAGES = 200;

export function defaultBudgetLimits(): BudgetLimits {
  return {
    mode: "limited",
    totalAmount: null,
    windows: UNSET_WINDOWS,
    accounts: [],
    placeholderCounts: true,
  };
}
