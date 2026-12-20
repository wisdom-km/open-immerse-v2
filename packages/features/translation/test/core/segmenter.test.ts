import { expect, it } from "vitest";

import { segmentBlocks } from "../../src/index.js";

const limits = { batchLimit: 10, hardLimit: 20 };

it("groups whole blocks and does not split or merge their text", () => {
  const result = segmentBlocks(
    [
      { id: "a", text: "12345" },
      { id: "b", text: "67890" },
      { id: "c", text: "xyz" },
    ],
    limits,
  );
  expect(result.tooLong).toEqual([]);
  expect(result.batches).toEqual([
    {
      blocks: [
        { id: "a", text: "12345" },
        { id: "b", text: "67890" },
      ],
    },
    { blocks: [{ id: "c", text: "xyz" }] },
  ]);
});

it("puts an oversized block in its own batch when it is still under the hard limit", () => {
  const result = segmentBlocks(
    [
      { id: "a", text: "short" },
      { id: "b", text: "0123456789ABC" },
    ],
    limits,
  );
  expect(result.batches).toEqual([
    { blocks: [{ id: "a", text: "short" }] },
    { blocks: [{ id: "b", text: "0123456789ABC" }] },
  ]);
});

it("marks a block block_too_long when it exceeds the hard limit", () => {
  const result = segmentBlocks([{ id: "long", text: "x".repeat(21) }], limits);
  expect(result.batches).toEqual([]);
  expect(result.tooLong).toEqual([{ id: "long", code: "block_too_long" }]);
});
