import { describe, expect, it } from "vitest";

import type { PageTextLayerExtract } from "@oi/contracts";

import { normalizeWholePageRecognition } from "../../src/pure.js";

describe("whole-page recognition", () => {
  it("AC-95 keeps a missing bbox as null and still returns the block", () => {
    const result = normalizeWholePageRecognition(
      {
        page: 1,
        blocks: [
          {
            kind: "paragraph",
            text: "Hello world.",
            latex: null,
            bbox: null,
          },
        ],
      },
      1,
      trustedLayer(),
    );
    expect(result.blocks).toHaveLength(1);
    expect(result.blocks[0]?.bbox).toBeNull();
    expect(result.blocks[0]?.text).toBe("Hello world.");
  });

  it("drops blocks that have neither text nor latex unless they are figures", () => {
    const result = normalizeWholePageRecognition(
      {
        blocks: [
          { kind: "paragraph", text: "  ", latex: null, bbox: box(0.1, 0.1) },
          { kind: "figure", text: null, latex: null, bbox: box(0.2, 0.4) },
        ],
      },
      1,
      trustedLayer(),
    );
    expect(result.blocks.map((block) => block.kind)).toEqual(["figure"]);
  });

  it("sorts blocks by reading order and places missing boxes last", () => {
    const result = normalizeWholePageRecognition(
      {
        blocks: [
          {
            kind: "paragraph",
            text: "second",
            latex: null,
            bbox: box(0.1, 0.4),
          },
          {
            kind: "paragraph",
            text: "no-box",
            latex: null,
            bbox: null,
          },
          {
            kind: "heading",
            text: "first",
            latex: null,
            bbox: box(0.1, 0.1),
          },
        ],
      },
      1,
      trustedLayer(),
    );
    expect(result.blocks.map((block) => block.text)).toEqual([
      "first",
      "second",
      "no-box",
    ]);
  });

  it("fills formula latex from R3 when the model omitted latex", () => {
    const result = normalizeWholePageRecognition(
      {
        blocks: [
          {
            kind: "formula_display",
            text: "E = mc^2",
            latex: null,
            bbox: box(0.2, 0.5),
          },
        ],
      },
      1,
      trustedLayer("E = mc^2"),
    );
    expect(result.blocks[0]?.latex).toBe("E = mc^2");
  });

  it("returns an empty block list when the page has no usable blocks", () => {
    const result = normalizeWholePageRecognition(
      { page: 2, blocks: [] },
      2,
      noneLayer(2),
    );
    expect(result).toEqual({ page: 2, blocks: [] });
  });

  it("maps unknown kinds to other and assigns a fallback block id", () => {
    const result = normalizeWholePageRecognition(
      {
        blocks: [{ kind: "sidebar", text: "note", latex: null, bbox: null }],
      },
      1,
      trustedLayer(),
    );
    expect(result.blocks[0]?.kind).toBe("other");
    expect(result.blocks[0]?.blockId).toBe("wp-p1-1");
  });
});

function trustedLayer(text = "Hello world."): PageTextLayerExtract {
  return {
    page: 1,
    textLayer: "trusted",
    glyphs: [
      {
        text,
        bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.04 },
      },
    ],
  };
}

function noneLayer(page: number): PageTextLayerExtract {
  return { page, textLayer: "none", glyphs: [] };
}

function box(x: number, y: number) {
  return { x, y, width: 0.3, height: 0.05 };
}
