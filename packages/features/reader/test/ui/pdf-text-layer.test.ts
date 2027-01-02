// @vitest-environment happy-dom
import { expect, it } from "vitest";

import { paintPdfTextLayer } from "../../src/ui/pdf-text-layer.js";
import { textPdf } from "../support/text-pdf.js";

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
