import { expect, it } from "vitest";

import {
  PROMPT_VERSION,
  cacheKeyParts,
  computeCacheKey,
  computeFormulaDigest,
  glossaryDigest,
  writingFromDisplayDecision,
  type CacheKeyInput,
} from "../../src/index.js";

const digest = computeFormulaDigest([
  {
    kind: "formula",
    display: "inline",
    writing: "latex",
    latex: "E=mc^2",
  },
]);

const base: CacheKeyInput = {
  placeholderText: "Energy ⟦f1⟧ is conserved.",
  blockKind: "paragraph",
  formulaDigest: digest,
  providerId: "vendor-a",
  modelId: "model-a",
  targetLang: "zh-CN",
  promptVersion: PROMPT_VERSION,
  polish: false,
  glossaryDigest: glossaryDigest([]),
  contextBefore: "",
  contextAfter: "",
};

it("returns the same cache key when the same input is hashed twice", () => {
  expect(computeCacheKey(base)).toBe(computeCacheKey({ ...base }));
  expect(computeCacheKey(base)).toMatch(/^[0-9a-f]{64}$/);
});

it("changes the cache key when the source text, model, language, prompt, or block kind changes", () => {
  const key = computeCacheKey(base);
  expect(computeCacheKey({ ...base, placeholderText: "Other ⟦f1⟧." })).not.toBe(
    key,
  );
  expect(computeCacheKey({ ...base, modelId: "model-b" })).not.toBe(key);
  expect(computeCacheKey({ ...base, targetLang: "zh-TW" })).not.toBe(key);
  expect(
    computeCacheKey({ ...base, promptVersion: "oi-tr-prompt/2" }),
  ).not.toBe(key);
  expect(computeCacheKey({ ...base, blockKind: "heading" })).not.toBe(key);
});

it("AC-57 changes the digest when latex becomes a crop and keeps it when only the verification label changes", () => {
  expect(writingFromDisplayDecision("verified-latex")).toBe("latex");
  expect(writingFromDisplayDecision("source-checked-latex")).toBe("latex");
  expect(writingFromDisplayDecision("format-checked-latex")).toBe("latex");
  expect(writingFromDisplayDecision("source-crop")).toBe("crop");
  expect(writingFromDisplayDecision("page-placeholder")).toBe("page_link");
  const latex = computeFormulaDigest([
    {
      kind: "formula",
      display: "inline",
      writing: "latex",
      latex: "E=mc^2",
    },
  ]);
  const checked = computeFormulaDigest([
    {
      kind: "formula",
      display: "inline",
      writing: "latex",
      latex: "E=mc^2",
    },
  ]);
  const crop = computeFormulaDigest([
    {
      kind: "formula",
      display: "inline",
      writing: "crop",
      assetHash: "aa".repeat(32),
    },
  ]);
  expect(checked).toBe(latex);
  expect(crop).not.toBe(latex);
});

it("AC-57 puts every prompt input into the cache key parts", () => {
  const parts = cacheKeyParts({
    ...base,
    contextBefore: "before",
    contextAfter: "after",
    polish: true,
  });
  expect(parts.placeholderTextHash).toHaveLength(64);
  expect(parts.blockKind).toBe("paragraph");
  expect(parts.formulaDigest).toBe(digest);
  expect(parts.modelId).toBe("model-a");
  expect(parts.targetLang).toBe("zh-CN");
  expect(parts.promptVersion).toBe(PROMPT_VERSION);
  expect(parts.polish).toBe(true);
  expect(parts.glossaryDigest).toBe(glossaryDigest([]));
  expect(parts.contextBeforeHash).not.toBe(parts.contextAfterHash);
});

it("AC-74 changes the glossary digest only when a hit term changes", () => {
  const hits = glossaryDigest([{ source: "loss", target: "损失" }]);
  const other = glossaryDigest([{ source: "loss", target: "损耗" }]);
  expect(hits).not.toBe(glossaryDigest([]));
  expect(other).not.toBe(hits);
  expect(computeCacheKey({ ...base, glossaryDigest: hits })).not.toBe(
    computeCacheKey(base),
  );
});
