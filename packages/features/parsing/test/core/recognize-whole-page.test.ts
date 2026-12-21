import { describe, expect, it } from "vitest";

import type { PageTextLayerExtract } from "@oi/contracts";

import { createRecognizeWholePage } from "../../src/index.js";
import { createFakeMultimodalProvider } from "../../src/testing/fake-multimodal-provider.js";
import type { PageImage } from "../../src/pure.js";

describe("recognize whole page", () => {
  it("AC-92 returns normalized whole-page blocks from the provider", async () => {
    const provider = createFakeMultimodalProvider({
      ok: true,
      value: {
        blocks: [
          {
            kind: "paragraph",
            text: "Body text.",
            latex: null,
            bbox: { x: 0.1, y: 0.2, width: 0.5, height: 0.08 },
          },
        ],
      },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: layer(1),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.page).toBe(1);
    expect(result.value.blocks[0]?.text).toBe("Body text.");
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]).toEqual({ pageImage: pageImage(1) });
  });

  it("passes documentId through to the multimodal provider", async () => {
    const provider = createFakeMultimodalProvider({
      ok: true,
      value: { page: 1, blocks: [] },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: layer(1),
      documentId: "doc-1",
    });
    expect(result.ok).toBe(true);
    expect(provider.calls).toEqual([
      { pageImage: pageImage(1), documentId: "doc-1" },
    ]);
  });

  it("passes a null documentId through to the multimodal provider", async () => {
    const provider = createFakeMultimodalProvider({
      ok: true,
      value: { page: 1, blocks: [] },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: layer(1),
      documentId: null,
    });
    expect(result.ok).toBe(true);
    expect(provider.calls).toEqual([
      { pageImage: pageImage(1), documentId: null },
    ]);
  });

  it("omits documentId on the provider request when the caller omits it", async () => {
    const provider = createFakeMultimodalProvider({
      ok: true,
      value: { page: 1, blocks: [] },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: layer(1),
    });
    expect(result.ok).toBe(true);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]).toEqual({ pageImage: pageImage(1) });
    expect(provider.calls[0]).not.toHaveProperty("documentId");
  });

  it("returns an empty recognition when the provider finds no blocks", async () => {
    const provider = createFakeMultimodalProvider({
      ok: true,
      value: { page: 1, blocks: [] },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: { page: 1, textLayer: "none", glyphs: [] },
    });
    expect(result).toEqual({ ok: true, value: { page: 1, blocks: [] } });
  });

  it("passes through a provider failure code", async () => {
    const provider = createFakeMultimodalProvider({
      ok: false,
      error: { code: "provider_failed", retryable: true },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: layer(1),
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "provider_failed", retryable: true },
    });
  });

  it("returns cancelled when the signal is already aborted", async () => {
    const provider = createFakeMultimodalProvider({
      ok: true,
      value: { blocks: [] },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: layer(1),
      signal: { aborted: true },
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
    expect(provider.calls).toHaveLength(0);
  });

  it("returns invalid_response when the provider JSON is not a whole-page object", async () => {
    const shapes: unknown[] = [
      null,
      42,
      "blocks",
      { error: "nope" },
      { blocks: "none" },
    ];
    for (const value of shapes) {
      const provider = createFakeMultimodalProvider({ ok: true, value });
      const result = await createRecognizeWholePage(provider)({
        pageImage: pageImage(1),
        textLayer: layer(1),
      });
      expect(result).toEqual({
        ok: false,
        error: { code: "invalid_response", retryable: false },
      });
    }
  });

  it("rejects a page image whose page does not match the text layer", async () => {
    const provider = createFakeMultimodalProvider({
      ok: true,
      value: { blocks: [] },
    });
    const result = await createRecognizeWholePage(provider)({
      pageImage: pageImage(1),
      textLayer: layer(2),
    });
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.error.code).toBe("page_mismatch");
    expect(provider.calls).toHaveLength(0);
  });
});

function pageImage(page: number): PageImage {
  return {
    page,
    mimeType: "image/png",
    bytes: new Uint8Array([1, 2, 3]),
  };
}

function layer(page: number): PageTextLayerExtract {
  return {
    page,
    textLayer: "trusted",
    glyphs: [
      {
        text: "Body text.",
        bbox: { x: 0.1, y: 0.2, width: 0.4, height: 0.04 },
      },
    ],
  };
}
