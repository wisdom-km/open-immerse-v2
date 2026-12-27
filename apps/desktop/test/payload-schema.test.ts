import { expect, it } from "vitest";

import { payloadMatches } from "../src/main/ipc/payload-schema.js";
import type { IpcJsonSchema } from "../src/main/ipc/registry.generated.js";

it("accepts a nested markdown document when refs resolve", () => {
  expect(payloadMatches(documentSchema(), legalDocument())).toBe(true);
  expect(payloadMatches(documentSchema(), deepDocument(80, 80))).toBe(true);
});

it("rejects an illegal nested inline node", () => {
  const schema = documentSchema();
  expect(
    payloadMatches(schema, {
      blocks: [
        {
          t: "paragraph",
          inline: [{ t: "strong", c: [{ t: "text", v: 1 }] }],
        },
      ],
    }),
  ).toBe(false);
  expect(
    payloadMatches(schema, {
      blocks: [{ t: "paragraph", inline: "nope" }],
    }),
  ).toBe(false);
});

it("rejects an unknown ref", () => {
  expect(payloadMatches({ $ref: "Missing" }, { t: "text", v: "x" })).toBe(
    false,
  );
});

it("rejects a self-ref cycle without looping", () => {
  const loop = {
    $id: "Loop",
    anyOf: [{ $ref: "Loop" }],
  } satisfies IpcJsonSchema;
  expect(payloadMatches(loop, { t: "text" })).toBe(false);
  const chain = {
    anyOf: [
      { $id: "A", $ref: "B" },
      { $id: "B", $ref: "A" },
    ],
  } satisfies IpcJsonSchema;
  expect(payloadMatches(chain, { t: "text" })).toBe(false);
  const looped: { t: string; c: unknown[] } = { t: "em", c: [] };
  looped.c.push(looped);
  expect(
    payloadMatches(documentSchema(), {
      blocks: [{ t: "paragraph", inline: [looped] }],
    }),
  ).toBe(false);
});

it("rejects a ref when the same id has two bodies", () => {
  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["value"],
    properties: {
      left: { $id: "Node", type: "string" },
      right: { $id: "Node", type: "number" },
      value: { $ref: "Node" },
    },
  } satisfies IpcJsonSchema;
  expect(payloadMatches(schema, { value: "a" })).toBe(false);
  expect(payloadMatches(schema, { value: 1 })).toBe(false);
});

it("keeps non-recursive schema results", () => {
  const closed = {
    type: "object",
    additionalProperties: false,
    required: ["id"],
    properties: { id: { type: "string" } },
  } satisfies IpcJsonSchema;
  expect(payloadMatches(closed, { id: "a" })).toBe(true);
  expect(payloadMatches(closed, { id: "a", extra: 1 })).toBe(false);
  expect(payloadMatches(closed, {})).toBe(false);
  expect(payloadMatches(null, undefined)).toBe(true);
  expect(payloadMatches(null, {})).toBe(false);
  expect(payloadMatches({ type: "integer" }, 2)).toBe(true);
  expect(payloadMatches({ type: "integer" }, 2.5)).toBe(false);
  expect(payloadMatches({ type: "null" }, null)).toBe(true);
  expect(payloadMatches({}, { t: "paragraph" })).toBe(true);
  expect(
    payloadMatches({ type: "array", items: {} }, [{ t: "paragraph" }]),
  ).toBe(true);
  expect(
    payloadMatches({ type: "array", items: { type: "string" } }, ["a"]),
  ).toBe(true);
  expect(payloadMatches({ type: "string", minLength: 2 }, "a")).toBe(false);
  expect(payloadMatches({ type: "string", pattern: "^a+$" }, "aaa")).toBe(true);
  expect(payloadMatches({ type: "string", pattern: "^a+$" }, "bbb")).toBe(
    false,
  );
  const units = {
    anyOf: [
      { type: "string", const: "bytes" },
      { type: "string", const: "pages" },
    ],
  } satisfies IpcJsonSchema;
  expect(payloadMatches(units, "bytes")).toBe(true);
  expect(payloadMatches(units, "lines")).toBe(false);
});

function documentSchema(): IpcJsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    required: ["blocks"],
    properties: {
      blocks: { type: "array", items: blockDef() },
      notes: { type: "array", items: inlineDef() },
    },
  };
}

function inlineDef(): IpcJsonSchema {
  return {
    $id: "Inline",
    anyOf: [
      {
        type: "object",
        additionalProperties: false,
        required: ["t", "v"],
        properties: {
          t: { const: "text" },
          v: { type: "string" },
        },
      },
      {
        type: "object",
        additionalProperties: false,
        required: ["t", "c"],
        properties: {
          t: {
            anyOf: [{ const: "em" }, { const: "strong" }, { const: "del" }],
          },
          c: { type: "array", items: { $ref: "Inline" } },
        },
      },
      {
        type: "object",
        additionalProperties: false,
        required: ["t", "destination", "c"],
        properties: {
          t: { const: "link" },
          destination: { type: "string" },
          c: { type: "array", items: { $ref: "Inline" } },
        },
      },
    ],
  };
}

function blockDef(): IpcJsonSchema {
  return {
    $id: "Block",
    anyOf: [
      {
        type: "object",
        additionalProperties: false,
        required: ["t", "inline"],
        properties: {
          t: { const: "paragraph" },
          inline: { type: "array", items: inlineDef() },
        },
      },
      {
        type: "object",
        additionalProperties: false,
        required: ["t", "blocks"],
        properties: {
          t: { const: "quote" },
          blocks: { type: "array", items: { $ref: "Block" } },
        },
      },
      {
        type: "object",
        additionalProperties: false,
        required: ["t", "items"],
        properties: {
          t: { const: "list" },
          items: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["blocks"],
              properties: {
                blocks: { type: "array", items: { $ref: "Block" } },
              },
            },
          },
        },
      },
    ],
  };
}

function legalDocument(): {
  readonly blocks: readonly unknown[];
  readonly notes: readonly unknown[];
} {
  return {
    blocks: [
      {
        t: "paragraph",
        inline: [
          { t: "strong", c: [{ t: "em", c: [{ t: "text", v: "hi" }] }] },
        ],
      },
      {
        t: "quote",
        blocks: [
          {
            t: "paragraph",
            inline: [
              {
                t: "link",
                destination: "https://example.com",
                c: [{ t: "text", v: "x" }],
              },
            ],
          },
        ],
      },
      {
        t: "list",
        items: [
          { blocks: [{ t: "paragraph", inline: [{ t: "text", v: "item" }] }] },
        ],
      },
    ],
    notes: [{ t: "text", v: "note" }],
  };
}

function deepDocument(
  quotes: number,
  emphases: number,
): {
  readonly blocks: readonly unknown[];
} {
  return { blocks: [nestedQuote(quotes, nestedEm(emphases))] };
}

function nestedQuote(depth: number, inline: unknown): unknown {
  if (depth === 0) {
    return { t: "paragraph", inline: [inline] };
  }
  return { t: "quote", blocks: [nestedQuote(depth - 1, inline)] };
}

function nestedEm(depth: number): unknown {
  if (depth === 0) {
    return { t: "text", v: "leaf" };
  }
  return { t: "em", c: [nestedEm(depth - 1)] };
}
