import type { UsageAmount } from "@oi/contracts";

export type UnitPrice = Readonly<{
  vendorId: string;
  capability: string;
  perRequest: number | null;
  perPage: number | null;
  perToken: number | null;
}>;

export type PriceBook = readonly UnitPrice[];

export type BillableUsage = Readonly<{
  requests: number;
  pages: number;
  tokens: number;
}>;

export function findUnitPrice(
  book: PriceBook,
  vendorId: string,
  capability: string,
): UnitPrice | undefined {
  return book.find(
    (price) => price.vendorId === vendorId && price.capability === capability,
  );
}

export function priceKnown(price: UnitPrice | undefined): boolean {
  if (price === undefined) {
    return false;
  }
  return (
    price.perRequest !== null ||
    price.perPage !== null ||
    price.perToken !== null
  );
}

export function estimateAmount(
  price: UnitPrice | undefined,
  usage: BillableUsage,
): UsageAmount {
  if (!priceKnown(price) || price === undefined) {
    return "unknown";
  }
  const parts = [
    partAmount(usage.requests, price.perRequest),
    partAmount(usage.pages, price.perPage),
    partAmount(usage.tokens, price.perToken),
  ];
  if (parts.some((part) => part === "unknown")) {
    return "unknown";
  }
  return parts.reduce<number>(
    (sum, part) => sum + (part === "unknown" ? 0 : part),
    0,
  );
}

function partAmount(quantity: number, unit: number | null): UsageAmount {
  if (quantity === 0) {
    return 0;
  }
  if (unit === null) {
    return "unknown";
  }
  return quantity * unit;
}

export function parseUnitPrice(value: unknown): UnitPrice | undefined {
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
  const perRequest = parsePriceField(row.perRequest);
  const perPage = parsePriceField(row.perPage);
  const perToken = parsePriceField(row.perToken);
  if (
    perRequest === undefined ||
    perPage === undefined ||
    perToken === undefined
  ) {
    return undefined;
  }
  return {
    vendorId: row.vendorId,
    capability: row.capability,
    perRequest,
    perPage,
    perToken,
  };
}

function parsePriceField(value: unknown): number | null | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}
