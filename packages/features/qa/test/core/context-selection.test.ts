import { expect, it } from "vitest";

import { acceptsImagesFromVision, selectQaContext } from "../../src/pure.js";
import { sampleBundle } from "../../src/testing/index.js";

it("AC-62 sends text-only context when the model does not accept images", () => {
  const context = selectQaContext(
    { acceptsImages: false, streaming: true, contextTokens: 1000 },
    sampleBundle().facts,
  );
  expect(context.kind).toBe("text");
  expect(context).not.toHaveProperty("crops");
  expect(
    context.captions.some((caption) => caption.includes("图像未提供")),
  ).toBe(true);
});

it("AC-62 includes region crops when the model accepts images", () => {
  const context = selectQaContext(
    { acceptsImages: true, streaming: true, contextTokens: 1000 },
    sampleBundle().facts,
  );
  expect(context.kind).toBe("text_and_crops");
  if (context.kind === "text_and_crops") {
    expect(context.crops).toHaveLength(1);
    expect(context.crops[0]?.assetId).toBe("asset-1");
  }
});

it("AC-62 treats unknown vision as text-only", () => {
  expect(acceptsImagesFromVision(undefined)).toBe(false);
  expect(acceptsImagesFromVision(false)).toBe(false);
  expect(acceptsImagesFromVision(true)).toBe(true);
  const context = selectQaContext(
    {
      acceptsImages: acceptsImagesFromVision(undefined),
      streaming: true,
      contextTokens: 1000,
    },
    sampleBundle().facts,
  );
  expect(context.kind).toBe("text");
  expect(context).not.toHaveProperty("crops");
});
