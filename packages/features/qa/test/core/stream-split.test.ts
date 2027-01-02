import { expect, it } from "vitest";

import { renderClosedBlocks, splitStreaming } from "../../src/index.js";

it("AC-47 keeps an unclosed formula in the tail and closes it after the pair arrives", () => {
  const open = splitStreaming("前文\n\n能量 $E=mc");
  expect(open.closedBlocks).toEqual(["前文"]);
  expect(open.unclosedTail).toContain("$E=mc");
  const closed = splitStreaming("前文\n\n能量 $E=mc^2$ 结束");
  expect(closed.unclosedTail).toContain("能量");
  expect(closed.closedBlocks).toEqual(["前文"]);
});

it("AC-30 renders closed answer blocks through markdown", () => {
  const docs = renderClosedBlocks(["质能 $E=mc^2$"]);
  expect(docs).toHaveLength(1);
  expect(docs[0]?.blocks.length).toBeGreaterThan(0);
});
