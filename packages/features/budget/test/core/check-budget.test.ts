import { expect, it } from "vitest";

import {
  checkBudget,
  defaultBudgetLimits,
  type BudgetLimits,
  type CheckBudgetSnapshot,
  type UnitPrice,
} from "../../src/pure.js";

const NOW = Date.parse("2026-12-20T12:00:00.000Z");
const ACCOUNT = { vendorId: "openai", capability: "translation" };

const PRICE: UnitPrice = {
  vendorId: "openai",
  capability: "translation",
  perRequest: 2,
  perPage: null,
  perToken: null,
};

function limits(partial: Partial<BudgetLimits> = {}): BudgetLimits {
  return { ...defaultBudgetLimits(), ...partial };
}

function snapshot(
  partial: Partial<CheckBudgetSnapshot> = {},
): CheckBudgetSnapshot {
  return {
    limits: limits(),
    prices: [PRICE],
    entries: [],
    nowMs: NOW,
    ...partial,
  };
}

function request(
  requests = 1,
  documentId: string | null = "doc-a",
): Parameters<typeof checkBudget>[1] {
  return {
    vendorId: ACCOUNT.vendorId,
    capability: ACCOUNT.capability,
    documentId,
    requests,
    pages: 0,
    tokens: 0,
  };
}

it("allows a request when every cap is unset in unlimited mode", () => {
  const result = checkBudget(
    snapshot({ limits: limits({ mode: "unlimited" }) }),
    request(),
  );
  expect(result).toEqual({ allowed: true, estimatedAmount: 2 });
});

it("refuses with budget_cap_unset when limited, price unknown, and no count cap", () => {
  const result = checkBudget(snapshot({ prices: [] }), request());
  expect(result).toEqual({
    code: "budget_cap_unset",
    account: ACCOUNT,
  });
});

it("refuses with budget_cap_unset when a used unit price is missing and no count cap", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({
        windows: { document: null, day: null, month: 1 },
      }),
      prices: [
        {
          vendorId: ACCOUNT.vendorId,
          capability: ACCOUNT.capability,
          perRequest: 1,
          perPage: null,
          perToken: null,
        },
      ],
    }),
    {
      vendorId: ACCOUNT.vendorId,
      capability: ACCOUNT.capability,
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 100000,
    },
  );
  expect(result).toEqual({
    code: "budget_cap_unset",
    account: ACCOUNT,
  });
});

it("refuses with budget_cap_unset when a request cap does not cover unpriced tokens", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({
        accounts: [
          {
            vendorId: ACCOUNT.vendorId,
            capability: ACCOUNT.capability,
            caps: {
              amount: null,
              requests: 5,
              pages: null,
              tokens: null,
              windows: { document: null, day: null, month: null },
            },
          },
        ],
      }),
    }),
    {
      vendorId: ACCOUNT.vendorId,
      capability: ACCOUNT.capability,
      documentId: "doc-a",
      requests: 1,
      pages: 0,
      tokens: 100000,
    },
  );
  expect(result).toEqual({
    code: "budget_cap_unset",
    account: ACCOUNT,
  });
});

it("refuses any paid request when the amount cap is zero", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({ totalAmount: 0 }),
    }),
    request(),
  );
  expect(result).toMatchObject({
    code: "budget_exhausted",
    limitKind: "amount",
  });
});

it("allows a request that lands exactly on the amount cap", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({ totalAmount: 2 }),
    }),
    request(1),
  );
  expect(result).toEqual({ allowed: true, estimatedAmount: 2 });
});

it("refuses the next request after the amount cap is already reached", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({ totalAmount: 2 }),
      entries: [
        {
          id: "r1",
          vendorId: ACCOUNT.vendorId,
          capability: ACCOUNT.capability,
          jobId: "job-1",
          documentId: "doc-a",
          status: "settled",
          reserved: { requests: 1, pages: 0, tokens: 0 },
          reservedAmount: 2,
          settled: { requests: 1, pages: 0, tokens: 0 },
          settledAmount: 2,
          createdAtMs: NOW,
          closedAtMs: NOW,
        },
      ],
    }),
    request(1),
  );
  expect(result).toMatchObject({
    code: "budget_exhausted",
    limitKind: "amount",
  });
  expect(result).not.toHaveProperty("failureKind");
});

it("does not apply a document window when documentId is null", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({
        windows: { document: 2, day: null, month: null },
      }),
    }),
    request(2, null),
  );
  expect(result).toEqual({ allowed: true, estimatedAmount: 4 });
});

it("applies a document window to an empty documentId string", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({
        windows: { document: 2, day: null, month: null },
      }),
    }),
    request(2, ""),
  );
  expect(result).toMatchObject({
    code: "budget_exhausted",
    limitKind: "amount",
  });
});

it("does not apply a document window to another document", () => {
  const result = checkBudget(
    snapshot({
      limits: limits({
        windows: { document: 2, day: null, month: null },
      }),
      entries: [
        {
          id: "r1",
          vendorId: ACCOUNT.vendorId,
          capability: ACCOUNT.capability,
          jobId: "job-1",
          documentId: "doc-a",
          status: "settled",
          reserved: { requests: 1, pages: 0, tokens: 0 },
          reservedAmount: 2,
          settled: { requests: 1, pages: 0, tokens: 0 },
          settledAmount: 2,
          createdAtMs: NOW,
          closedAtMs: NOW,
        },
      ],
    }),
    request(1, "doc-b"),
  );
  expect(result).toEqual({ allowed: true, estimatedAmount: 2 });
});
