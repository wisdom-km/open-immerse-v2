import type { NormalizedBBox } from "./pdf-extract-port.js";

export function normalizedBBoxFromViewportRect(input: {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly pageWidth: number;
  readonly pageHeight: number;
}): NormalizedBBox | undefined {
  if (!positive(input.pageWidth) || !positive(input.pageHeight)) {
    return undefined;
  }
  const left = clamp01(Math.min(input.left, input.right) / input.pageWidth);
  const right = clamp01(Math.max(input.left, input.right) / input.pageWidth);
  const top = clamp01(Math.min(input.top, input.bottom) / input.pageHeight);
  const bottom = clamp01(Math.max(input.top, input.bottom) / input.pageHeight);
  const width = right - left;
  const height = bottom - top;
  if (!(width > 0) || !(height > 0)) {
    return undefined;
  }
  return { x: left, y: top, width, height };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}
