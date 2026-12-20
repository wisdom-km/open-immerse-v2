import { describe, expect, it } from "vitest";

import type { WholePageBlock, WholePageRecognition } from "@oi/contracts";

import { assignStableBlockIds } from "../../src/index.js";

const BOX = { x: 0.1, y: 0.2, width: 0.3, height: 0.05 };

describe("stable blockId", () => {
  it("returns the same blockId when recognition content is unchanged", () => {
    const first = assignStableBlockIds(pageWith("Hello world", "provider-a"));
    const second = assignStableBlockIds(pageWith("Hello world", "provider-b"));
    expect(first.blocks[0]?.blockId).toBe(second.blocks[0]?.blockId);
    expect(first.blocks[0]?.blockId.startsWith("b1-p1-t")).toBe(true);
  });

  it("changes blockId when normalized text changes", () => {
    const first = assignStableBlockIds(pageWith("Hello world", "a"));
    const second = assignStableBlockIds(pageWith("Hello there", "a"));
    expect(first.blocks[0]?.blockId).not.toBe(second.blocks[0]?.blockId);
  });

  it("ignores incoming provider blockId and whitespace-only text drift", () => {
    const first = assignStableBlockIds(pageWith("Hello   world", "x"));
    const second = assignStableBlockIds(pageWith("Hello world", "y"));
    expect(first.blocks[0]?.blockId).toBe(second.blocks[0]?.blockId);
  });

  it("adds a collision suffix when two blocks share the same seed", () => {
    const recognition: WholePageRecognition = {
      page: 1,
      blocks: [block("Same", "a"), block("Same", "b")],
    };
    const assigned = assignStableBlockIds(recognition);
    const first = assigned.blocks[0]?.blockId;
    const second = assigned.blocks[1]?.blockId;
    expect(first).toBeDefined();
    expect(second).toBe(`${first ?? ""}-2`);
  });
});

function pageWith(text: string, blockId: string): WholePageRecognition {
  return { page: 1, blocks: [block(text, blockId)] };
}

function block(text: string, blockId: string): WholePageBlock {
  return {
    blockId,
    kind: "paragraph",
    text,
    latex: null,
    bbox: BOX,
  };
}
