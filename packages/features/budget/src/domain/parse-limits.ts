import {
  parseCapValue,
  type AccountCaps,
  type AccountLimit,
  type BudgetLimits,
  type BudgetMode,
  type WindowCaps,
} from "./budget-limits.js";

export function parseBudgetLimits(value: unknown): BudgetLimits | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const row = value as Record<string, unknown>;
  const mode = parseMode(row.mode);
  const totalAmount = parseCapValue(row.totalAmount);
  const windows = parseWindows(row.windows);
  const accounts = parseAccounts(row.accounts);
  if (
    mode === undefined ||
    totalAmount === undefined ||
    windows === undefined ||
    accounts === undefined
  ) {
    return undefined;
  }
  return { mode, totalAmount, windows, accounts };
}

function parseMode(value: unknown): BudgetMode | undefined {
  if (value === "limited" || value === "unlimited") {
    return value;
  }
  return undefined;
}

function parseWindows(value: unknown): WindowCaps | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const row = value as Record<string, unknown>;
  const document = parseCapValue(row.document);
  const day = parseCapValue(row.day);
  const month = parseCapValue(row.month);
  if (document === undefined || day === undefined || month === undefined) {
    return undefined;
  }
  return { document, day, month };
}

function parseAccounts(value: unknown): readonly AccountLimit[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const accounts: AccountLimit[] = [];
  for (const item of value) {
    const parsed = parseAccount(item);
    if (parsed === undefined) {
      return undefined;
    }
    accounts.push(parsed);
  }
  return accounts;
}

function parseAccount(value: unknown): AccountLimit | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const row = value as Record<string, unknown>;
  if (typeof row.vendorId !== "string" || row.vendorId.length < 1) {
    return undefined;
  }
  if (typeof row.capability !== "string" || row.capability.length < 1) {
    return undefined;
  }
  const caps = parseAccountCaps(row.caps);
  if (caps === undefined) {
    return undefined;
  }
  return { vendorId: row.vendorId, capability: row.capability, caps };
}

function parseAccountCaps(value: unknown): AccountCaps | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const row = value as Record<string, unknown>;
  const amount = parseCapValue(row.amount);
  const requests = parseCapValue(row.requests);
  const pages = parseCapValue(row.pages);
  const tokens = parseCapValue(row.tokens);
  const windows = parseWindows(row.windows);
  if (
    amount === undefined ||
    requests === undefined ||
    pages === undefined ||
    tokens === undefined ||
    windows === undefined
  ) {
    return undefined;
  }
  return { amount, requests, pages, tokens, windows };
}
