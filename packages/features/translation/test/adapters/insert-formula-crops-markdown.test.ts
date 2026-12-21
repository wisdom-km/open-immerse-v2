import { expect, it } from "vitest";

import { renderMarkdown } from "../../../markdown/src/index.js";
import { insertFormulaCrops } from "../../src/pure.js";

it("keeps two same-offset crops in input order after real renderMarkdown", () => {
  const doc = renderMarkdown("见图。", "translation");
  const inserted = insertFormulaCrops(doc, [
    cropAt("f1", 1, "a1"),
    cropAt("f2", 1, "a2"),
  ]);
  expect(cropIds(inserted.blocks)).toEqual(["f1", "f2"]);
});

it("keeps three same-offset crops in input order after real renderMarkdown", () => {
  const doc = renderMarkdown("见图。", "translation");
  const inserted = insertFormulaCrops(doc, [
    cropAt("f1", 1, "a1"),
    cropAt("f2", 1, "a2"),
    cropAt("f3", 1, "a3"),
  ]);
  expect(cropIds(inserted.blocks)).toEqual(["f1", "f2", "f3"]);
});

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
