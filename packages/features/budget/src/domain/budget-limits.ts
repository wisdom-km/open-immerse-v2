export type BudgetMode = "limited" | "unlimited";

/** `null` 表示这一档没有设上限。`0` 是零上限。 */
export type CapValue = number | null;

export type WindowCaps = Readonly<{
  document: CapValue;
  day: CapValue;
  month: CapValue;
}>;

export type AccountCaps = Readonly<{
  amount: CapValue;
  requests: CapValue;
  pages: CapValue;
  tokens: CapValue;
  windows: WindowCaps;
}>;

export type AccountLimit = Readonly<{
  vendorId: string;
  capability: string;
  caps: AccountCaps;
}>;

export type BudgetLimits = Readonly<{
  mode: BudgetMode;
  totalAmount: CapValue;
  windows: WindowCaps;
  accounts: readonly AccountLimit[];
  /**
   * 仅新安装默认上限为 true。用户写入 `bud_limits` 后不再带此标记。
   * 为 true 时启用占位次数窗口（每小时 / 每日 / 单篇页数）。
   */
  placeholderCounts?: boolean;
}>;

export const UNSET_WINDOWS: WindowCaps = {
  document: null,
  day: null,
  month: null,
};

export const UNSET_ACCOUNT_CAPS: AccountCaps = {
  amount: null,
  requests: null,
  pages: null,
  tokens: null,
  windows: UNSET_WINDOWS,
};

export function accountKey(vendorId: string, capability: string): string {
  return `${vendorId}\u0000${capability}`;
}

export function findAccountCaps(
  limits: BudgetLimits,
  vendorId: string,
  capability: string,
): AccountCaps {
  const key = accountKey(vendorId, capability);
  for (const account of limits.accounts) {
    if (accountKey(account.vendorId, account.capability) === key) {
      return account.caps;
    }
  }
  return UNSET_ACCOUNT_CAPS;
}

export function parseCapValue(value: unknown): CapValue | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

export function replaceAccountLimit(
  limits: BudgetLimits,
  next: AccountLimit,
): BudgetLimits {
  const key = accountKey(next.vendorId, next.capability);
  const kept = limits.accounts.filter(
    (account) => accountKey(account.vendorId, account.capability) !== key,
  );
  return { ...limits, accounts: [...kept, next] };
}
