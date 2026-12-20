import { expect, it } from "vitest";

import { extractTextSpans } from "../../src/renderer/pdf-extract/extract-text-spans.js";
import { fakePage, fakeViewport, textItem } from "./pdf-extract-fixtures.js";

it("maps a pdf baseline box onto a top-left normalized bbox at 0 degrees", async () => {
  const result = await extractTextSpans(
    fakePage({
      width: 200,
      height: 400,
      rotation: 0,
      items: [
        textItem({
          str: "Hello",
          x: 20,
          y: 360,
          width: 40,
          height: 10,
          hasEOL: true,
        }),
      ],
    }),
    1,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.spans).toHaveLength(1);
  const span = result.value.spans[0];
  expect(span?.text).toBe("Hello");
  expect(span?.orderIndex).toBe(0);
  expect(span?.lineIndex).toBe(0);
  expect(span?.fontName).toBe("F1");
  expect(span?.bbox.x).toBeCloseTo(20 / 200);
  expect(span?.bbox.y).toBeCloseTo((400 - 370) / 400);
  expect(span?.bbox.width).toBeCloseTo(40 / 200);
  expect(span?.bbox.height).toBeCloseTo(10 / 400);
  expect(result.value.glyphs[0]).toEqual({
    text: "Hello",
    bbox: span?.bbox,
  });
});

it("keeps reading order and starts a new line after hasEOL", async () => {
  const result = await extractTextSpans(
    fakePage({
      width: 200,
      height: 200,
      rotation: 0,
      items: [
        textItem({
          str: "One",
          x: 10,
          y: 180,
          width: 20,
          height: 10,
          hasEOL: true,
        }),
        textItem({
          str: "Two",
          x: 10,
          y: 160,
          width: 20,
          height: 10,
        }),
      ],
    }),
    3,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.page).toBe(3);
  expect(result.value.spans.map((span) => span.text)).toEqual(["One", "Two"]);
  expect(result.value.spans.map((span) => span.orderIndex)).toEqual([0, 1]);
  expect(result.value.spans.map((span) => span.lineIndex)).toEqual([0, 1]);
});

it("drops whitespace-only items and marked-content noise", async () => {
  const result = await extractTextSpans(
    fakePage({
      width: 200,
      height: 200,
      rotation: 0,
      items: [
        { type: "beginMarkedContent", id: "p1" },
        textItem({ str: "   ", x: 10, y: 180, width: 8, height: 10 }),
        textItem({ str: "Keep", x: 10, y: 160, width: 24, height: 10 }),
        textItem({ str: "", x: 40, y: 160, width: 4, height: 10 }),
      ],
    }),
    1,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.spans.map((span) => span.text)).toEqual(["Keep"]);
});

it("returns zero spans for an empty page", async () => {
  const result = await extractTextSpans(
    fakePage({ width: 200, height: 200, rotation: 0, items: [] }),
    1,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.spans).toEqual([]);
  expect(result.value.glyphs).toEqual([]);
});

it("returns zero spans for a scan page whose text items are blank", async () => {
  const result = await extractTextSpans(
    fakePage({
      width: 200,
      height: 200,
      rotation: 0,
      items: [
        textItem({ str: " ", x: 0, y: 0, width: 1, height: 1 }),
        textItem({ str: "\n", x: 0, y: 10, width: 1, height: 1 }),
      ],
    }),
    1,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.spans).toHaveLength(0);
});

it("normalizes the same pdf point through 90 180 and 270 degree viewports", async () => {
  const item = textItem({
    str: "A",
    x: 20,
    y: 50,
    width: 10,
    height: 8,
  });
  for (const rotation of [90, 180, 270] as const) {
    const result = await extractTextSpans(
      fakePage({
        width: 200,
        height: 100,
        rotation,
        items: [item],
      }),
      1,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const viewport = fakeViewport(200, 100, rotation, 1);
    const expected = expectedNormalized(item, viewport);
    const bbox = result.value.spans[0]?.bbox;
    expect(bbox?.x).toBeCloseTo(expected.x);
    expect(bbox?.y).toBeCloseTo(expected.y);
    expect(bbox?.width).toBeCloseTo(expected.width);
    expect(bbox?.height).toBeCloseTo(expected.height);
    expect(result.value.rotation).toBe(rotation);
    expect(bboxInUnitSquare(bbox)).toBe(true);
  }
});

it("places a ttb column below the origin at 0 degrees", async () => {
  const item = verticalItem();
  const result = await extractTextSpans(
    fakePage({
      width: 200,
      height: 300,
      rotation: 0,
      items: [item],
    }),
    1,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  const bbox = result.value.spans[0]?.bbox;
  expect(result.value.spans[0]?.dir).toBe("ttb");
  expect(bbox?.x).toBeCloseTo(90 / 200);
  expect(bbox?.y).toBeCloseTo((300 - 250) / 300);
  expect(bbox?.width).toBeCloseTo(20 / 200);
  expect(bbox?.height).toBeCloseTo(80 / 300);
  expect(bbox?.y ?? 0).toBeGreaterThanOrEqual((300 - 250) / 300 - 1e-9);
  expect((bbox?.y ?? 0) + (bbox?.height ?? 0)).toBeGreaterThan(
    (300 - 250) / 300,
  );
  expect(bboxInUnitSquare(bbox)).toBe(true);
});

it("keeps a ttb column on the origin-down region after 90 degree rotation", async () => {
  const item = verticalItem();
  const result = await extractTextSpans(
    fakePage({
      width: 200,
      height: 300,
      rotation: 90,
      items: [item],
    }),
    1,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  const viewport = fakeViewport(200, 300, 90, 1);
  const expected = expectedVerticalNormalized(item, viewport);
  const bbox = result.value.spans[0]?.bbox;
  expect(bbox?.x).toBeCloseTo(expected.x);
  expect(bbox?.y).toBeCloseTo(expected.y);
  expect(bbox?.width).toBeCloseTo(expected.width);
  expect(bbox?.height).toBeCloseTo(expected.height);
  expect(coversVerticalColumn(item, viewport, bbox)).toBe(true);
  expect(bboxInUnitSquare(bbox)).toBe(true);
});

it("returns text_extract_failed when getTextContent rejects", async () => {
  const result = await extractTextSpans(
    fakePage({
      width: 200,
      height: 200,
      rotation: 0,
      textError: true,
    }),
    1,
  );
  expect(result).toEqual({
    ok: false,
    error: { code: "text_extract_failed" },
  });
});

function verticalItem(): Record<string, unknown> {
  return textItem({
    str: "中文BC",
    x: 100,
    y: 250,
    width: 20,
    height: 80,
    dir: "ttb",
    fontName: "STSong-Light",
    transform: [20, 0, 0, 20, 100, 250],
  });
}

function expectedVerticalNormalized(
  item: Record<string, unknown>,
  viewport: ReturnType<typeof fakeViewport>,
): { x: number; y: number; width: number; height: number } {
  const transform = item.transform;
  if (!Array.isArray(transform)) {
    throw new Error("transform");
  }
  const originX = Number(transform[4]);
  const originY = Number(transform[5]);
  const half = Number(item.width) / 2;
  const height = Number(item.height);
  const corners = [
    viewport.convertToViewportPoint(originX - half, originY),
    viewport.convertToViewportPoint(originX + half, originY),
    viewport.convertToViewportPoint(originX - half, originY - height),
    viewport.convertToViewportPoint(originX + half, originY - height),
  ];
  const xs = corners.map((point) => point[0] ?? 0);
  const ys = corners.map((point) => point[1] ?? 0);
  const left = Math.min(...xs) / viewport.width;
  const right = Math.max(...xs) / viewport.width;
  const top = Math.min(...ys) / viewport.height;
  const bottom = Math.max(...ys) / viewport.height;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function coversVerticalColumn(
  item: Record<string, unknown>,
  viewport: ReturnType<typeof fakeViewport>,
  bbox: { x: number; y: number; width: number; height: number } | undefined,
): boolean {
  if (bbox === undefined) {
    return false;
  }
  const transform = item.transform;
  if (!Array.isArray(transform)) {
    return false;
  }
  const origin = viewport.convertToViewportPoint(
    Number(transform[4]),
    Number(transform[5]),
  );
  const below = viewport.convertToViewportPoint(
    Number(transform[4]),
    Number(transform[5]) - Number(item.height),
  );
  const originX = (origin[0] ?? 0) / viewport.width;
  const originY = (origin[1] ?? 0) / viewport.height;
  const belowX = (below[0] ?? 0) / viewport.width;
  const belowY = (below[1] ?? 0) / viewport.height;
  return (
    pointInBBox(originX, originY, bbox) && pointInBBox(belowX, belowY, bbox)
  );
}

function pointInBBox(
  x: number,
  y: number,
  bbox: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    x >= bbox.x - 1e-9 &&
    y >= bbox.y - 1e-9 &&
    x <= bbox.x + bbox.width + 1e-9 &&
    y <= bbox.y + bbox.height + 1e-9
  );
}

function expectedNormalized(
  item: Record<string, unknown>,
  viewport: ReturnType<typeof fakeViewport>,
): { x: number; y: number; width: number; height: number } {
  const transform = item.transform;
  if (!Array.isArray(transform)) {
    throw new Error("transform");
  }
  const x = Number(transform[4]);
  const y = Number(transform[5]);
  const width = Number(item.width);
  const height = Number(item.height);
  const corners = [
    viewport.convertToViewportPoint(x, y),
    viewport.convertToViewportPoint(x + width, y),
    viewport.convertToViewportPoint(x, y + height),
    viewport.convertToViewportPoint(x + width, y + height),
  ];
  const xs = corners.map((point) => point[0] ?? 0);
  const ys = corners.map((point) => point[1] ?? 0);
  const left = Math.min(...xs) / viewport.width;
  const right = Math.max(...xs) / viewport.width;
  const top = Math.min(...ys) / viewport.height;
  const bottom = Math.max(...ys) / viewport.height;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function bboxInUnitSquare(
  bbox: { x: number; y: number; width: number; height: number } | undefined,
): boolean {
  if (bbox === undefined) {
    return false;
  }
  return (
    bbox.x >= 0 &&
    bbox.y >= 0 &&
    bbox.width > 0 &&
    bbox.height > 0 &&
    bbox.x + bbox.width <= 1 + 1e-9 &&
    bbox.y + bbox.height <= 1 + 1e-9
  );
}
