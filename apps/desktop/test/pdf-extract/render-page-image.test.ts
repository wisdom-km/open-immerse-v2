import { expect, it } from "vitest";

import {
  createFakeCanvasFactory,
  fakePage,
} from "../../src/renderer/pdf-extract/pdf-extract-fixtures.js";
import { renderPageImage } from "../../src/renderer/pdf-extract/render-page-image.js";

it("renders a png page image and releases the canvas", async () => {
  const canvases = createFakeCanvasFactory();
  const result = await renderPageImage(
    fakePage({ width: 72, height: 144, rotation: 0 }),
    1,
    {
      dpi: 72,
      maxEdgePx: 1000,
      format: "png",
      canvasFactory: canvases.factory,
    },
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.pixelWidth).toBe(72);
  expect(result.value.pixelHeight).toBe(144);
  expect(result.value.mimeType).toBe("image/png");
  expect(result.value.dataUrl.startsWith("data:image/png;base64,")).toBe(true);
  expect(result.value.bytes.byteLength).toBeGreaterThan(0);
  expect(canvases.canvases).toHaveLength(1);
  expect(canvases.canvases[0]?.released()).toBe(true);
  expect(canvases.canvases[0]?.lastMime).toBe("image/png");
});

it("caps pixel size when maxEdgePx is smaller than the dpi raster", async () => {
  const canvases = createFakeCanvasFactory();
  const result = await renderPageImage(
    fakePage({ width: 1000, height: 400, rotation: 0 }),
    2,
    {
      dpi: 144,
      maxEdgePx: 200,
      format: "png",
      canvasFactory: canvases.factory,
    },
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.pixelWidth).toBe(200);
  expect(result.value.pixelHeight).toBe(80);
  expect(Math.max(result.value.pixelWidth, result.value.pixelHeight)).toBe(200);
});

it("encodes jpeg with the given quality", async () => {
  const canvases = createFakeCanvasFactory({
    dataUrl:
      "data:image/jpeg;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  });
  const result = await renderPageImage(
    fakePage({ width: 72, height: 72, rotation: 0 }),
    1,
    {
      dpi: 72,
      maxEdgePx: 100,
      format: "jpeg",
      jpegQuality: 0.8,
      canvasFactory: canvases.factory,
    },
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.mimeType).toBe("image/jpeg");
  expect(canvases.canvases[0]?.lastMime).toBe("image/jpeg");
  expect(canvases.canvases[0]?.lastQuality).toBe(0.8);
});

it("releases the canvas when rendering fails", async () => {
  const canvases = createFakeCanvasFactory();
  const result = await renderPageImage(
    fakePage({
      width: 72,
      height: 72,
      rotation: 0,
      render: () => Promise.reject(new Error("paint")),
    }),
    1,
    {
      dpi: 72,
      maxEdgePx: 100,
      format: "png",
      canvasFactory: canvases.factory,
    },
  );
  expect(result).toEqual({ ok: false, error: { code: "render_failed" } });
  expect(canvases.canvases[0]?.released()).toBe(true);
});

it("releases the canvas when the 2d context is missing", async () => {
  const canvases = createFakeCanvasFactory({ context: null });
  const result = await renderPageImage(
    fakePage({ width: 72, height: 72, rotation: 0 }),
    1,
    {
      dpi: 72,
      maxEdgePx: 100,
      format: "png",
      canvasFactory: canvases.factory,
    },
  );
  expect(result).toEqual({ ok: false, error: { code: "canvas_unavailable" } });
  expect(canvases.canvases[0]?.released()).toBe(true);
});

it("rejects a non-positive page number before creating a canvas", async () => {
  const canvases = createFakeCanvasFactory();
  const result = await renderPageImage(
    fakePage({ width: 72, height: 72, rotation: 0 }),
    0,
    {
      dpi: 72,
      maxEdgePx: 100,
      format: "png",
      canvasFactory: canvases.factory,
    },
  );
  expect(result).toEqual({ ok: false, error: { code: "invalid_page" } });
  expect(canvases.canvases).toHaveLength(0);
});

it("uses swapped display size when the page is rotated 90 degrees", async () => {
  const canvases = createFakeCanvasFactory();
  const result = await renderPageImage(
    fakePage({ width: 200, height: 100, rotation: 90 }),
    1,
    {
      dpi: 72,
      maxEdgePx: 1000,
      format: "png",
      canvasFactory: canvases.factory,
    },
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.pageWidthPt).toBe(100);
  expect(result.value.pageHeightPt).toBe(200);
  expect(result.value.rotation).toBe(90);
  expect(result.value.pixelWidth).toBe(100);
  expect(result.value.pixelHeight).toBe(200);
});
