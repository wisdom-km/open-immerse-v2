import type { AppStorage, SqlValue } from "@oi/platform-node";

import type { LedgerStore } from "../application/ports/ledger-store.js";
import { defaultBudgetLimits } from "../domain/default-caps.js";
import type { BudgetLimits } from "../domain/budget-limits.js";
import type { LedgerEntry, LedgerStatus } from "../domain/budget-ledger.js";
import { parseBudgetLimits } from "../domain/parse-limits.js";
import {
  parseUnitPrice,
  type PriceBook,
  type UnitPrice,
} from "../domain/price-book.js";

const SELECT_LIMITS =
  "SELECT mode, total_amount, document_amount, day_amount, month_amount, accounts_json FROM bud_limits WHERE id = 1";
const UPSERT_LIMITS = `INSERT INTO bud_limits (id, mode, total_amount, document_amount, day_amount, month_amount, accounts_json)
VALUES (1, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  mode = excluded.mode,
  total_amount = excluded.total_amount,
  document_amount = excluded.document_amount,
  day_amount = excluded.day_amount,
  month_amount = excluded.month_amount,
  accounts_json = excluded.accounts_json`;
const SELECT_PRICES =
  "SELECT vendor_id, capability, per_request, per_page, per_token FROM bud_prices";
const DELETE_PRICES = "DELETE FROM bud_prices";
const INSERT_PRICE =
  "INSERT INTO bud_prices (vendor_id, capability, per_request, per_page, per_token) VALUES (?, ?, ?, ?, ?)";
const SELECT_ENTRIES = `SELECT id, vendor_id, capability, job_id, document_id, status,
  reserved_requests, reserved_pages, reserved_tokens, reserved_amount,
  settled_requests, settled_pages, settled_tokens, settled_amount,
  created_at_ms, closed_at_ms FROM bud_entries`;
const SELECT_ENTRY = `${SELECT_ENTRIES} WHERE id = ?`;
const UPSERT_ENTRY = `INSERT INTO bud_entries (
  id, vendor_id, capability, job_id, document_id, status,
  reserved_requests, reserved_pages, reserved_tokens, reserved_amount,
  settled_requests, settled_pages, settled_tokens, settled_amount,
  created_at_ms, closed_at_ms
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  status = excluded.status,
  settled_requests = excluded.settled_requests,
  settled_pages = excluded.settled_pages,
  settled_tokens = excluded.settled_tokens,
  settled_amount = excluded.settled_amount,
  closed_at_ms = excluded.closed_at_ms`;

export function createSqliteLedgerStore(storage: AppStorage): LedgerStore {
  return {
    loadLimits: () => loadLimits(storage),
    saveLimits: (limits) => {
      saveLimits(storage, limits);
    },
    loadPrices: () => loadPrices(storage),
    savePrices: (prices) => {
      savePrices(storage, prices);
    },
    listEntries: () => listEntries(storage),
    findEntry: (id) => findEntry(storage, id),
    upsertEntry: (entry) => {
      upsertEntry(storage, entry);
    },
    transaction: (work) => storage.transaction(work),
  };
}

function loadLimits(storage: AppStorage): BudgetLimits {
  const row = storage.query(SELECT_LIMITS);
  if (row === undefined) {
    return defaultBudgetLimits();
  }
  const parsed = parseBudgetLimits({
    mode: row.mode,
    totalAmount: row.total_amount,
    windows: {
      document: row.document_amount,
      day: row.day_amount,
      month: row.month_amount,
    },
    accounts: parseJson(row.accounts_json),
  });
  return parsed ?? defaultBudgetLimits();
}

function saveLimits(storage: AppStorage, limits: BudgetLimits): void {
  storage.execute(UPSERT_LIMITS, [
    limits.mode,
    limits.totalAmount,
    limits.windows.document,
    limits.windows.day,
    limits.windows.month,
    JSON.stringify(limits.accounts),
  ]);
}

function loadPrices(storage: AppStorage): PriceBook {
  return storage.queryAll(SELECT_PRICES).flatMap((row) => {
    const parsed = parseUnitPrice({
      vendorId: row.vendor_id,
      capability: row.capability,
      perRequest: row.per_request,
      perPage: row.per_page,
      perToken: row.per_token,
    });
    return parsed === undefined ? [] : [parsed];
  });
}

function savePrices(storage: AppStorage, prices: PriceBook): void {
  storage.execute(DELETE_PRICES);
  for (const price of prices) {
    insertPrice(storage, price);
  }
}

function insertPrice(storage: AppStorage, price: UnitPrice): void {
  storage.execute(INSERT_PRICE, [
    price.vendorId,
    price.capability,
    price.perRequest,
    price.perPage,
    price.perToken,
  ]);
}

function listEntries(storage: AppStorage): readonly LedgerEntry[] {
  return storage.queryAll(SELECT_ENTRIES).flatMap((row) => {
    const parsed = parseEntry(row);
    return parsed === undefined ? [] : [parsed];
  });
}

function findEntry(storage: AppStorage, id: string): LedgerEntry | undefined {
  const row = storage.query(SELECT_ENTRY, [id]);
  return row === undefined ? undefined : parseEntry(row);
}

function upsertEntry(storage: AppStorage, entry: LedgerEntry): void {
  storage.execute(UPSERT_ENTRY, entryParams(entry));
}

function entryParams(entry: LedgerEntry): SqlValue[] {
  return [
    entry.id,
    entry.vendorId,
    entry.capability,
    entry.jobId,
    entry.documentId,
    entry.status,
    entry.reserved.requests,
    entry.reserved.pages,
    entry.reserved.tokens,
    amountSql(entry.reservedAmount),
    entry.settled?.requests ?? null,
    entry.settled?.pages ?? null,
    entry.settled?.tokens ?? null,
    entry.settledAmount === null ? null : amountSql(entry.settledAmount),
    entry.createdAtMs,
    entry.closedAtMs,
  ];
}

function amountSql(amount: LedgerEntry["reservedAmount"]): SqlValue {
  return amount === "unknown" ? null : amount;
}

function parseEntry(row: Record<string, unknown>): LedgerEntry | undefined {
  const status = parseStatus(row.status);
  if (
    typeof row.id !== "string" ||
    typeof row.vendor_id !== "string" ||
    typeof row.capability !== "string" ||
    typeof row.job_id !== "string" ||
    status === undefined ||
    typeof row.created_at_ms !== "number"
  ) {
    return undefined;
  }
  const reserved = parseUsage(
    row.reserved_requests,
    row.reserved_pages,
    row.reserved_tokens,
  );
  if (reserved === undefined) {
    return undefined;
  }
  return {
    id: row.id,
    vendorId: row.vendor_id,
    capability: row.capability,
    jobId: row.job_id,
    documentId: typeof row.document_id === "string" ? row.document_id : null,
    status,
    reserved,
    reservedAmount: parseAmount(row.reserved_amount),
    settled: parseOptionalUsage(
      row.settled_requests,
      row.settled_pages,
      row.settled_tokens,
    ),
    settledAmount:
      row.settled_amount === null || row.settled_amount === undefined
        ? status === "settled"
          ? "unknown"
          : null
        : parseAmount(row.settled_amount),
    createdAtMs: row.created_at_ms,
    closedAtMs: typeof row.closed_at_ms === "number" ? row.closed_at_ms : null,
  };
}

function parseStatus(value: unknown): LedgerStatus | undefined {
  if (value === "reserved" || value === "settled" || value === "released") {
    return value;
  }
  return undefined;
}

function parseUsage(
  requests: unknown,
  pages: unknown,
  tokens: unknown,
): LedgerEntry["reserved"] | undefined {
  if (
    typeof requests !== "number" ||
    typeof pages !== "number" ||
    typeof tokens !== "number"
  ) {
    return undefined;
  }
  return { requests, pages, tokens };
}

function parseOptionalUsage(
  requests: unknown,
  pages: unknown,
  tokens: unknown,
): LedgerEntry["settled"] {
  if (requests === null || requests === undefined) {
    return null;
  }
  return parseUsage(requests, pages, tokens) ?? null;
}

function parseAmount(value: unknown): LedgerEntry["reservedAmount"] {
  if (value === null || value === undefined) {
    return "unknown";
  }
  return typeof value === "number" ? value : "unknown";
}

function parseJson(value: unknown): unknown {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}
