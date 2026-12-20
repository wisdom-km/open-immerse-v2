import { describe, expect, it } from "vitest";

import type {
  PageTextLayerExtract,
  TextLayerGlyph,
  WholePageBlock,
  WholePageRecognition,
} from "@oi/contracts";

import { bboxAlign, bboxAlignDetailed } from "../../src/pure.js";

describe("bbox-align AC-95", () => {
  it("AC-95 shrinks a single-column paragraph to the glyph union", () => {
    const result = bboxAlign(singleColumnPage(), singleColumnLayer());
    const block = result.blocks[0];
    expect(block?.alignment).toBe("aligned");
    expect(block?.alignedBBox).toEqual({
      x: 0.12,
      y: 0.21,
      width: 0.2,
      height: 0.03,
    });
  });

  it("AC-95 keeps two-column blocks on their own glyphs", () => {
    const result = bboxAlign(twoColumnPage(), twoColumnLayer());
    expect(result.blocks[0]?.alignment).toBe("aligned");
    expect(result.blocks[1]?.alignment).toBe("aligned");
    expect(result.blocks[0]?.alignedBBox?.x).toBeLessThan(0.5);
    expect(result.blocks[1]?.alignedBBox?.x).toBeGreaterThan(0.5);
  });

  it("AC-95 aligns a paragraph that continues on the next line", () => {
    const result = bboxAlign(crossLinePage(), crossLineLayer());
    expect(result.blocks[0]?.alignment).toBe("aligned");
    expect(result.blocks[0]?.alignedBBox?.height).toBeGreaterThan(0.04);
  });

  it("AC-95 aligns a formula block from latex against text-layer glyphs", () => {
    const result = bboxAlign(formulaPage(), formulaLayer());
    expect(result.blocks[0]?.alignment).toBe("aligned");
    expect(result.blocks[0]?.alignedBBox).not.toBeNull();
  });

  it("AC-95 marks every block page_level when the page has no text layer", () => {
    const result = bboxAlignDetailed(singleColumnPage(), scanLayer());
    expect(
      result.blocks.every((block) => block.alignment === "page_level"),
    ).toBe(true);
    expect(result.blocks.every((block) => block.alignedBBox === null)).toBe(
      true,
    );
    expect(
      result.blocks.every((block) => block.fallback === "page_level"),
    ).toBe(true);
    expect(
      result.blocks.filter((block) => block.alignment === "aligned"),
    ).toHaveLength(0);
  });

  it("AC-95 keeps a null bbox out of precise regions", () => {
    const recognition: WholePageRecognition = {
      page: 1,
      blocks: [
        {
          blockId: "raw",
          kind: "paragraph",
          text: "Hello",
          latex: null,
          bbox: null,
        },
      ],
    };
    const result = bboxAlignDetailed(recognition, singleColumnLayer());
    expect(result.blocks[0]?.alignment).toBe("unaligned");
    expect(result.blocks[0]?.alignedBBox).toBeNull();
    expect(result.blocks[0]?.fallback).toBe("unaligned");
  });

  it("AC-95 falls back to page_level when glyphs do not match", () => {
    const recognition = singleColumnPage();
    const extract: PageTextLayerExtract = {
      page: 1,
      textLayer: "trusted",
      glyphs: [glyph("ZZZ", 0.12, 0.21, 0.05, 0.03)],
    };
    const result = bboxAlignDetailed(recognition, extract);
    expect(result.blocks[0]?.alignment).toBe("page_level");
    expect(result.blocks[0]?.confidence).toBe(0);
  });

  it("AC-95 fuzzy match keeps a spanning box on the left column glyphs", () => {
    const recognition: WholePageRecognition = {
      page: 1,
      blocks: [paragraph("Left colunm text", 0.05, 0.2, 0.9, 0.08)],
    };
    const result = bboxAlign(recognition, twoColumnLayer());
    const box = result.blocks[0]?.alignedBBox;
    expect(result.blocks[0]?.alignment).toBe("aligned");
    expect(box).not.toBeNull();
    expect(box?.x).toBeLessThan(0.5);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(0.5);
    expect(box?.width).toBeLessThan(0.5);
  });

  it("AC-95 fuzzy match keeps staggered two-column baselines on the left column", () => {
    const extract: PageTextLayerExtract = {
      page: 1,
      textLayer: "trusted",
      glyphs: [
        glyph("Left", 0.08, 0.215, 0.08, 0.03),
        glyph("column", 0.17, 0.215, 0.1, 0.03),
        glyph("text", 0.28, 0.215, 0.08, 0.03),
        glyph("Right", 0.58, 0.2, 0.1, 0.03),
        glyph("column", 0.69, 0.2, 0.1, 0.03),
        glyph("text", 0.8, 0.2, 0.08, 0.03),
      ],
    };
    const recognition: WholePageRecognition = {
      page: 1,
      blocks: [paragraph("Left colunm text", 0.05, 0.2, 0.9, 0.08)],
    };
    const result = bboxAlign(recognition, extract);
    const box = result.blocks[0]?.alignedBBox;
    expect(result.blocks[0]?.alignment).toBe("aligned");
    expect(box).not.toBeNull();
    expect(box?.x).toBeLessThan(0.5);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(0.5);
    expect(box?.width).toBeLessThan(0.5);
  });

  it("AC-95 aligns a spanning box to left-column glyphs across two lines", () => {
    const extract = twoLineTwoColumnLayer();
    const exact: WholePageRecognition = {
      page: 1,
      blocks: [paragraph("Left column text", 0.05, 0.2, 0.9, 0.12)],
    };
    const fuzzy: WholePageRecognition = {
      page: 1,
      blocks: [paragraph("Left colunm text", 0.05, 0.2, 0.9, 0.12)],
    };
    for (const recognition of [exact, fuzzy]) {
      const result = bboxAlign(recognition, extract);
      const box = result.blocks[0]?.alignedBBox;
      expect(result.blocks[0]?.alignment).toBe("aligned");
      expect(box).not.toBeNull();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(0.5);
      expect(box?.height).toBeGreaterThan(0.04);
    }
  });

  it("AC-95 keeps a justified single line aligned when word gaps exceed 0.05", () => {
    const extract: PageTextLayerExtract = {
      page: 1,
      textLayer: "trusted",
      glyphs: [
        glyph("The", 0.1, 0.21, 0.06, 0.03),
        glyph("quick", 0.22, 0.21, 0.08, 0.03),
        glyph("brown", 0.36, 0.21, 0.08, 0.03),
        glyph("fox", 0.5, 0.21, 0.06, 0.03),
      ],
    };
    const recognition: WholePageRecognition = {
      page: 1,
      blocks: [paragraph("The quick brown fox", 0.08, 0.2, 0.5, 0.06)],
    };
    const result = bboxAlign(recognition, extract);
    const box = result.blocks[0]?.alignedBBox;
    expect(result.blocks[0]?.alignment).toBe("aligned");
    expect(box?.x).toBeCloseTo(0.1);
    expect(box?.y).toBeCloseTo(0.21);
    expect(box?.width).toBeCloseTo(0.46);
    expect(box?.height).toBeCloseTo(0.03);
  });

  it("AC-95 falls back to page_level when fuzzy strings exceed the LCS cap", () => {
    const longNeedle = `Hello${"x".repeat(1200)}`;
    const longGlyph = `Zello${"y".repeat(1200)}`;
    const extract: PageTextLayerExtract = {
      page: 1,
      textLayer: "trusted",
      glyphs: [glyph(longGlyph, 0.12, 0.21, 0.2, 0.03)],
    };
    const recognition: WholePageRecognition = {
      page: 1,
      blocks: [paragraph(longNeedle, 0.1, 0.2, 0.3, 0.06)],
    };
    const result = bboxAlignDetailed(recognition, extract);
    expect(result.blocks[0]?.alignment).toBe("page_level");
  });

  it("AC-95 fuzzy match does not widen the box to an extra unused glyph", () => {
    const extract: PageTextLayerExtract = {
      page: 1,
      textLayer: "trusted",
      glyphs: [
        glyph("Hello", 0.12, 0.21, 0.08, 0.03),
        glyph("world", 0.21, 0.21, 0.11, 0.03),
        glyph("99", 0.34, 0.21, 0.04, 0.03),
      ],
    };
    const recognition: WholePageRecognition = {
      page: 1,
      blocks: [paragraph("Hello wor1d", 0.1, 0.2, 0.3, 0.06)],
    };
    const result = bboxAlign(recognition, extract);
    expect(result.blocks[0]?.alignment).toBe("aligned");
    expect(result.blocks[0]?.alignedBBox).toEqual({
      x: 0.12,
      y: 0.21,
      width: 0.2,
      height: 0.03,
    });
  });
});

function singleColumnPage(): WholePageRecognition {
  return {
    page: 1,
    blocks: [paragraph("Hello world", 0.1, 0.2, 0.3, 0.06)],
  };
}

function singleColumnLayer(): PageTextLayerExtract {
  return {
    page: 1,
    textLayer: "trusted",
    glyphs: [
      glyph("Hello", 0.12, 0.21, 0.08, 0.03),
      glyph("world", 0.21, 0.21, 0.11, 0.03),
    ],
  };
}

function twoColumnPage(): WholePageRecognition {
  return {
    page: 1,
    blocks: [
      paragraph("Left column text", 0.05, 0.2, 0.4, 0.08),
      paragraph("Right column text", 0.55, 0.2, 0.4, 0.08),
    ],
  };
}

function twoColumnLayer(): PageTextLayerExtract {
  return {
    page: 1,
    textLayer: "trusted",
    glyphs: [
      glyph("Left", 0.08, 0.21, 0.08, 0.03),
      glyph("column", 0.17, 0.21, 0.1, 0.03),
      glyph("text", 0.28, 0.21, 0.08, 0.03),
      glyph("Right", 0.58, 0.21, 0.1, 0.03),
      glyph("column", 0.69, 0.21, 0.1, 0.03),
      glyph("text", 0.8, 0.21, 0.08, 0.03),
    ],
  };
}

function crossLinePage(): WholePageRecognition {
  return {
    page: 1,
    blocks: [paragraph("Hello world", 0.1, 0.2, 0.4, 0.1)],
  };
}

function crossLineLayer(): PageTextLayerExtract {
  return {
    page: 1,
    textLayer: "trusted",
    glyphs: [
      glyph("Hello", 0.12, 0.21, 0.1, 0.03),
      glyph("world", 0.12, 0.26, 0.1, 0.03),
    ],
  };
}

function formulaPage(): WholePageRecognition {
  return {
    page: 1,
    blocks: [
      {
        blockId: "raw",
        kind: "formula_display",
        text: null,
        latex: "E=mc^2",
        bbox: { x: 0.3, y: 0.4, width: 0.3, height: 0.06 },
      },
    ],
  };
}

function formulaLayer(): PageTextLayerExtract {
  return {
    page: 1,
    textLayer: "trusted",
    glyphs: [
      glyph("E", 0.32, 0.41, 0.03, 0.03),
      glyph("=", 0.36, 0.41, 0.03, 0.03),
      glyph("mc", 0.4, 0.41, 0.05, 0.03),
      glyph("2", 0.46, 0.41, 0.03, 0.03),
    ],
  };
}

function twoLineTwoColumnLayer(): PageTextLayerExtract {
  return {
    page: 1,
    textLayer: "trusted",
    glyphs: [
      glyph("Left", 0.08, 0.21, 0.08, 0.03),
      glyph("column", 0.17, 0.21, 0.1, 0.03),
      glyph("Right", 0.58, 0.21, 0.1, 0.03),
      glyph("column", 0.69, 0.21, 0.1, 0.03),
      glyph("text", 0.08, 0.26, 0.08, 0.03),
      glyph("here", 0.58, 0.26, 0.08, 0.03),
    ],
  };
}

function scanLayer(): PageTextLayerExtract {
  return { page: 1, textLayer: "none", glyphs: [] };
}

function paragraph(
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
): WholePageBlock {
  return {
    blockId: "raw",
    kind: "paragraph",
    text,
    latex: null,
    bbox: { x, y, width, height },
  };
}

function glyph(
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
): TextLayerGlyph {
  return { text, bbox: { x, y, width, height } };
}
