import { expect, it } from "vitest";

import { extractPlaceholders, restoreMarkdown } from "../../src/pure.js";

it("escapes model markup before restoring latex", () => {
  const extracted = extractPlaceholders({ sourceText: "See $x$." });
  const restored = restoreMarkdown(
    "见 $x$ 与 ⟦f1⟧。\n# 标题",
    extracted.fragments,
  );
  expect(restored.markdown).toContain("\\$x\\$");
  expect(restored.markdown).toContain("$x$");
  expect(restored.markdown).toContain("\\# 标题");
});

it("omits crop formulas from markdown and records crop positions", () => {
  const extracted = extractPlaceholders({
    sourceText: "Left FORMULA right",
    formulas: [
      {
        start: 5,
        end: 12,
        display: "inline",
        decision: "source-crop",
        latex: "a+b",
        assetId: "asset-1",
        assetHash: "hash-1",
        page: null,
      },
    ],
  });
  expect(extracted.placeholderText).toBe("Left ⟦f1⟧ right");
  const restored = restoreMarkdown("左 ⟦f1⟧ 右", extracted.fragments);
  expect(restored.markdown).toBe("左  右");
  expect(restored.markdown.includes("a+b")).toBe(false);
  expect(restored.crops).toEqual([
    {
      fragmentId: "f1",
      at: 2,
      display: "inline",
      kind: "crop",
      assetId: "asset-1",
      page: null,
    },
  ]);
});

it("writes display latex on its own lines", () => {
  const extracted = extractPlaceholders({ sourceText: "Eq $$a$$ end" });
  const restored = restoreMarkdown("式 ⟦f1⟧ 完", extracted.fragments);
  expect(restored.markdown).toContain("\n$$\na\n$$\n");
});
