// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

import { paintPdfTextLayer } from "../../src/ui/pdf-text-layer.js";
import { textPdf } from "../support/text-pdf.js";

const canvasProto = HTMLCanvasElement.prototype;
const originalGetContext = canvasProto.getContext.bind(canvasProto);

afterEach(() => {
  canvasProto.getContext = originalGetContext;
  vi.restoreAllMocks();
});

it("renders selectable spans from a PDF text layer", async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({
    data: textPdf("HelloLayer"),
    useWasm: false,
  });
  const doc = await task.promise;
  const page = await doc.getPage(1);
  const layer = document.createElement("div");
  document.body.append(layer);
  try {
    await paintPdfTextLayer(page, layer, 1);
    expect(layer.classList.contains("oi-reader-text-layer")).toBe(true);
    expect(layer.textContent).toContain("HelloLayer");
    expect(layer.querySelector("span")).toBeTruthy();
    const span = layer.querySelector("span");
    if (span === null) {
      throw new Error("span");
    }
    const range = document.createRange();
    range.selectNodeContents(span);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    expect(selection?.toString()).toContain("HelloLayer");
  } finally {
    await task.destroy();
    layer.remove();
  }
});

it("paints pdf.js TextLayer spans from text items that keep fontName and styles", async () => {
  stubCanvas2d();
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({
    data: textPdf("StyledLayer"),
    useWasm: false,
  });
  const doc = await task.promise;
  const page = await doc.getPage(1);
  const layer = document.createElement("div");
  document.body.append(layer);
  try {
    await paintPdfTextLayer(page, layer, 1);
    const span = layer.querySelector("span");
    expect(span?.textContent).toBe("StyledLayer");
    expect(span?.getAttribute("role")).toBe("presentation");
  } finally {
    await task.destroy();
    layer.remove();
  }
});

it("falls back to positioned spans when text content has no styles", async () => {
  stubCanvas2d();
  const layer = document.createElement("div");
  await paintPdfTextLayer(
    {
      getViewport() {
        return {
          width: 200,
          height: 120,
          scale: 1,
          rawDims: { pageWidth: 200, pageHeight: 120, pageX: 0, pageY: 0 },
        };
      },
      getTextContent() {
        return Promise.resolve({
          items: [
            {
              str: "MissingStyles",
              transform: [12, 0, 0, 12, 20, 80],
              width: 80,
              height: 12,
              fontName: "g_d0_f1",
            },
          ],
        });
      },
    },
    layer,
    1,
  );
  expect(layer.textContent).toBe("MissingStyles");
  expect(layer.querySelector("span")?.style.left).toBe("20px");
  expect(layer.querySelector("span")?.getAttribute("role")).toBeNull();
});

it("falls back to positioned spans when TextLayer.render rejects", async () => {
  stubCanvas2d();
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  vi.spyOn(pdfjs.TextLayer.prototype, "render").mockRejectedValue(
    new Error("render failed"),
  );
  const layer = document.createElement("div");
  await paintPdfTextLayer(
    {
      getViewport() {
        return {
          width: 200,
          height: 120,
          scale: 1,
          rawDims: { pageWidth: 200, pageHeight: 120, pageX: 0, pageY: 0 },
        };
      },
      getTextContent() {
        return Promise.resolve({
          items: [
            {
              str: "RenderFailed",
              transform: [12, 0, 0, 12, 24, 80],
              width: 80,
              height: 12,
              fontName: "g_d0_f1",
            },
          ],
          styles: {
            g_d0_f1: {
              fontFamily: "sans-serif",
              ascent: 0.8,
              descent: -0.2,
              vertical: false,
            },
          },
        });
      },
    },
    layer,
    1,
  );
  expect(layer.textContent).toBe("RenderFailed");
  expect(layer.querySelector("span")?.style.left).toBe("24px");
});

it("places fallback spans when the page has text items but no PDF viewport", async () => {
  const layer = document.createElement("div");
  await paintPdfTextLayer(
    {
      getViewport() {
        return { width: 200, height: 120 };
      },
      getTextContent() {
        return Promise.resolve({
          items: [
            {
              str: "FallbackQuote",
              transform: [12, 0, 0, 12, 20, 80],
              width: 80,
              height: 12,
            },
          ],
        });
      },
    },
    layer,
    1,
  );
  expect(layer.textContent).toBe("FallbackQuote");
  expect(layer.querySelector("span")?.style.left).toBe("20px");
});

function stubCanvas2d(): void {
  const canvas = document.createElement("canvas");
  canvasProto.getContext = (() => ({
    font: "",
    canvas,
    measureText(text: string) {
      return {
        width: text.length * 8,
        fontBoundingBoxAscent: 8,
        fontBoundingBoxDescent: 2,
      };
    },
  })) as unknown as typeof canvasProto.getContext;
}
