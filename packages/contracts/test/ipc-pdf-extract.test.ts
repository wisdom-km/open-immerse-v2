import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import type { IpcCommandDescriptor } from "../src/ipc/descriptor.js";
import {
  onExtractPage,
  pdfExtractIpc,
  submitPageExtract,
  type PdfExtractChannel,
} from "../src/ipc/pdf-extract.js";
import { pdfExtractIpc as exportedPdfExtractIpc } from "../src/index.js";

const documentId = "ab".repeat(32);
const requestId = "req-1";

const glyph = {
  text: "A",
  bbox: { x: 0.1, y: 0.2, width: 0.05, height: 0.03 },
} as const;

const span = {
  text: "A",
  bbox: { x: 0.1, y: 0.2, width: 0.05, height: 0.03 },
  orderIndex: 0,
  lineIndex: 0,
  fontName: "Times",
  fontHeight: 12,
  dir: "ltr",
  hasEOL: false,
} as const;

const success = {
  requestId,
  documentId,
  page: 1,
  pageCount: 4,
  ok: true,
  assetId: "page-image-1",
  mimeType: "image/png",
  textLayer: "trusted",
  glyphs: [glyph],
  spans: [span],
} as const;

it("exposes every pdf extract descriptor for the extract host", () => {
  for (const descriptor of pdfExtractIpc) {
    expect(descriptor.expose).toBe(true);
  }
  expect(exportedPdfExtractIpc).toBe(pdfExtractIpc);
});

it("lists the internal pdf extract channels", () => {
  expectTypeOf<PdfExtractChannel>().toEqualTypeOf<
    "pdfExtract.onExtractPage" | "pdfExtract.submitPageExtract"
  >();
  expect(pdfExtractIpc.map((descriptor) => descriptor.channel)).toEqual([
    "pdfExtract.onExtractPage",
    "pdfExtract.submitPageExtract",
  ]);
});

it("matches the submit command descriptor shape", () => {
  expectTypeOf(submitPageExtract).toExtend<IpcCommandDescriptor>();
  expect(submitPageExtract.idempotent).toBe(true);
});

it("accepts an extract request and rejects a path or page zero", () => {
  expect(
    Value.Check(onExtractPage.payload, {
      requestId,
      documentId,
      page: 2,
    }),
  ).toBe(true);
  expect(
    Value.Check(onExtractPage.payload, {
      requestId,
      documentId,
      page: 2,
      path: "/tmp/paper.pdf",
    }),
  ).toBe(false);
  expect(
    Value.Check(onExtractPage.payload, {
      requestId,
      documentId,
      page: 0,
    }),
  ).toBe(false);
  expect(
    Value.Check(onExtractPage.payload, {
      requestId: "",
      documentId,
      page: 1,
    }),
  ).toBe(false);
});

it("accepts a page extract result that references an asset id", () => {
  expect(Value.Check(submitPageExtract.request, success)).toBe(true);
  expect(
    Value.Check(submitPageExtract.request, {
      ...success,
      glyphs: [],
      spans: [],
      textLayer: "none",
    }),
  ).toBe(true);
});

it("rejects page image bytes, data urls, and absolute paths on submit", () => {
  expect(
    Value.Check(submitPageExtract.request, {
      ...success,
      bytes: [1, 2, 3],
    }),
  ).toBe(false);
  expect(
    Value.Check(submitPageExtract.request, {
      ...success,
      dataUrl: "data:image/png;base64,AAAA",
    }),
  ).toBe(false);
  expect(
    Value.Check(submitPageExtract.request, {
      ...success,
      assetId: "/tmp/page.png",
    }),
  ).toBe(false);
  expect(
    Value.Check(submitPageExtract.request, {
      ...success,
      path: "/tmp/page.png",
    }),
  ).toBe(false);
  expect(
    Value.Check(submitPageExtract.request, {
      ...success,
      filePath: "/tmp/page.png",
    }),
  ).toBe(false);
});

it("accepts a failure report without a page image asset", () => {
  expect(
    Value.Check(submitPageExtract.request, {
      requestId,
      documentId,
      page: 1,
      pageCount: 4,
      ok: false,
      code: "render_failed",
      retryable: true,
    }),
  ).toBe(true);
  expect(
    Value.Check(submitPageExtract.request, {
      requestId,
      documentId,
      page: 1,
      pageCount: null,
      ok: false,
      code: "not_found",
      retryable: false,
    }),
  ).toBe(true);
  expect(
    Value.Check(submitPageExtract.request, {
      requestId,
      documentId,
      page: 1,
      pageCount: 4,
      ok: false,
      code: "render_failed",
      retryable: true,
      assetId: "page-image-1",
    }),
  ).toBe(false);
});
