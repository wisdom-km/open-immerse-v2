import { expect, it } from "vitest";

import { insertFormulaCrops } from "../../src/pure.js";

it("inserts a crop node at the recorded markdown offset", () => {
  const doc = paragraphDoc("见图。");
  const inserted = insertFormulaCrops(doc, [
    {
      fragmentId: "f1",
      at: 1,
      display: "inline",
      kind: "crop",
      assetId: "asset-1",
    },
  ]);
  expect(inserted.blocks.map((block) => block.t)).toEqual([
    "paragraph",
    "formula_crop",
    "paragraph",
  ]);
  expect(inserted.blocks[1]).toEqual({
    t: "formula_crop",
    src: { start: 1, end: 1 },
    crop: {
      type: "formula_crop",
      display: "inline",
      assetId: "asset-1",
      fragmentId: "f1",
    },
  });
  expect(textOf(inserted.blocks[0])).toBe("见");
  expect(textOf(inserted.blocks[2])).toBe("图。");
});

it("inserts a page placeholder node for page_link crops", () => {
  const inserted = insertFormulaCrops(paragraphDoc("式"), [
    {
      fragmentId: "f2",
      at: 1,
      display: "block",
      kind: "page_link",
      page: 3,
    },
  ]);
  expect(inserted.blocks[1]).toEqual({
    t: "formula_crop",
    src: { start: 1, end: 1 },
    crop: {
      type: "formula_crop",
      display: "block",
      kind: "page_link",
      page: 3,
      fragmentId: "f2",
    },
  });
});

it("keeps input order when two crops share the same markdown offset", () => {
  const inserted = insertFormulaCrops(paragraphDoc("见图。"), [
    cropAt("f1", 1, "a1"),
    cropAt("f2", 1, "a2"),
  ]);
  expect(cropIds(inserted.blocks)).toEqual(["f1", "f2"]);
});

it("keeps input order when three crops share the same markdown offset", () => {
  const inserted = insertFormulaCrops(paragraphDoc("见图。"), [
    cropAt("f1", 1, "a1"),
    cropAt("f2", 1, "a2"),
    cropAt("f3", 1, "a3"),
  ]);
  expect(cropIds(inserted.blocks)).toEqual(["f1", "f2", "f3"]);
});

it("inserts multiple crops from later offsets so earlier positions stay stable", () => {
  const inserted = insertFormulaCrops(paragraphDoc("abcd"), [
    {
      fragmentId: "f1",
      at: 1,
      display: "inline",
      kind: "crop",
      assetId: "a1",
    },
    {
      fragmentId: "f2",
      at: 3,
      display: "inline",
      kind: "crop",
      assetId: "a2",
    },
  ]);
  expect(inserted.blocks.map((block) => block.t)).toEqual([
    "paragraph",
    "formula_crop",
    "paragraph",
    "formula_crop",
    "paragraph",
  ]);
  expect(textOf(inserted.blocks[0])).toBe("a");
  expect(textOf(inserted.blocks[2])).toBe("bc");
  expect(textOf(inserted.blocks[4])).toBe("d");
});

function paragraphDoc(text: string) {
  return {
    blocks: [
      {
        t: "paragraph",
        inline: [{ t: "text", v: text, src: { start: 0, end: text.length } }],
        src: { start: 0, end: text.length },
      },
    ],
  };
}

function textOf(block: { inline?: readonly { v?: string }[] } | undefined) {
  return block?.inline?.map((node) => node.v ?? "").join("") ?? "";
}

function cropAt(fragmentId: string, at: number, assetId: string) {
  return {
    fragmentId,
    at,
    display: "inline" as const,
    kind: "crop" as const,
    assetId,
  };
}

function cropIds(
  blocks: readonly { t: string; crop?: { fragmentId?: string } }[],
) {
  return blocks.flatMap((block) =>
    block.t === "formula_crop" && block.crop?.fragmentId !== undefined
      ? [block.crop.fragmentId]
      : [],
  );
}
