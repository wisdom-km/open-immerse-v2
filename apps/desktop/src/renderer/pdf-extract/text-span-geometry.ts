import { normalizedBBoxFromViewportRect } from "./normalized-bbox.js";
import type {
  NormalizedBBox,
  PdfTextItemPort,
  PdfViewportPort,
} from "./pdf-extract-port.js";

export function textItemBBox(
  item: PdfTextItemPort,
  viewport: PdfViewportPort,
): NormalizedBBox | undefined {
  const corners = pdfCorners(item);
  if (corners === undefined) {
    return undefined;
  }
  const viewportPoints = corners.map((corner) =>
    viewportPoint(viewport, corner.x, corner.y),
  );
  if (viewportPoints.some((point) => point === undefined)) {
    return undefined;
  }
  const xs = viewportPoints.map((point) => point?.[0] ?? 0);
  const ys = viewportPoints.map((point) => point?.[1] ?? 0);
  return normalizedBBoxFromViewportRect({
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
    pageWidth: viewport.width,
    pageHeight: viewport.height,
  });
}

export function readTextItem(value: unknown): PdfTextItemPort | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  if (!("str" in value) || typeof value.str !== "string") {
    return undefined;
  }
  if (!("transform" in value) || !isNumberTuple(value.transform, 6)) {
    return undefined;
  }
  if (!("width" in value) || typeof value.width !== "number") {
    return undefined;
  }
  if (!("height" in value) || typeof value.height !== "number") {
    return undefined;
  }
  return {
    str: value.str,
    dir: readDir(value),
    transform: value.transform,
    width: value.width,
    height: value.height,
    fontName: readFontName(value),
    hasEOL: "hasEOL" in value && value.hasEOL === true,
  };
}

function pdfCorners(
  item: PdfTextItemPort,
): readonly { readonly x: number; readonly y: number }[] | undefined {
  const matrix = item.transform;
  const originX = matrix[4];
  const originY = matrix[5];
  if (originX === undefined || originY === undefined) {
    return undefined;
  }
  const baseline = unitVector(matrix[0], matrix[1]);
  const up = unitVector(matrix[2], matrix[3]);
  if (baseline === undefined || up === undefined) {
    return undefined;
  }
  if (item.dir === "ttb") {
    return verticalCorners(item, originX, originY, baseline, up);
  }
  const width = item.width;
  const height = textHeight(item);
  if (!Number.isFinite(width) || !Number.isFinite(height) || height <= 0) {
    return undefined;
  }
  return [
    { x: originX, y: originY },
    { x: originX + baseline.x * width, y: originY + baseline.y * width },
    { x: originX + up.x * height, y: originY + up.y * height },
    {
      x: originX + baseline.x * width + up.x * height,
      y: originY + baseline.y * width + up.y * height,
    },
  ];
}

function verticalCorners(
  item: PdfTextItemPort,
  originX: number,
  originY: number,
  across: { readonly x: number; readonly y: number },
  along: { readonly x: number; readonly y: number },
): readonly { readonly x: number; readonly y: number }[] | undefined {
  const width = item.width;
  const height = item.height;
  if (
    !Number.isFinite(width) ||
    width <= 0 ||
    !Number.isFinite(height) ||
    height <= 0
  ) {
    return undefined;
  }
  const half = width / 2;
  return [
    localPoint(originX, originY, across, along, -half, 0),
    localPoint(originX, originY, across, along, half, 0),
    localPoint(originX, originY, across, along, -half, -height),
    localPoint(originX, originY, across, along, half, -height),
  ];
}

function localPoint(
  originX: number,
  originY: number,
  across: { readonly x: number; readonly y: number },
  along: { readonly x: number; readonly y: number },
  localX: number,
  localY: number,
): { readonly x: number; readonly y: number } {
  return {
    x: originX + across.x * localX + along.x * localY,
    y: originY + across.y * localX + along.y * localY,
  };
}

function textHeight(item: PdfTextItemPort): number {
  if (Number.isFinite(item.height) && item.height > 0) {
    return item.height;
  }
  const vertical = Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0);
  return vertical;
}

function unitVector(
  x: number | undefined,
  y: number | undefined,
): { readonly x: number; readonly y: number } | undefined {
  if (x === undefined || y === undefined) {
    return undefined;
  }
  const length = Math.hypot(x, y);
  if (!Number.isFinite(length) || length === 0) {
    return undefined;
  }
  return { x: x / length, y: y / length };
}

function viewportPoint(
  viewport: PdfViewportPort,
  x: number,
  y: number,
): readonly [number, number] | undefined {
  const point = viewport.convertToViewportPoint(x, y);
  const vx = point[0];
  const vy = point[1];
  if (typeof vx !== "number" || typeof vy !== "number") {
    return undefined;
  }
  if (!Number.isFinite(vx) || !Number.isFinite(vy)) {
    return undefined;
  }
  return [vx, vy];
}

function isNumberTuple(
  value: unknown,
  length: number,
): value is readonly number[] {
  if (!Array.isArray(value) || value.length < length) {
    return false;
  }
  return value
    .slice(0, length)
    .every((entry) => typeof entry === "number" && Number.isFinite(entry));
}

function readDir(value: object): string {
  if ("dir" in value && typeof value.dir === "string") {
    return value.dir;
  }
  return "ltr";
}

function readFontName(value: object): string {
  if ("fontName" in value && typeof value.fontName === "string") {
    return value.fontName;
  }
  return "";
}
