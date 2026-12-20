/** PDF 用户单位默认是 1/72 英寸。 */
export const PDF_POINTS_PER_INCH = 72;

export type PageImageScale = Readonly<{
  scale: number;
  pixelWidth: number;
  pixelHeight: number;
}>;

export function pageImageScale(input: {
  readonly pageWidthPt: number;
  readonly pageHeightPt: number;
  readonly dpi: number;
  readonly maxEdgePx: number;
}): PageImageScale | undefined {
  if (
    !positive(input.pageWidthPt) ||
    !positive(input.pageHeightPt) ||
    !positive(input.dpi) ||
    !positive(input.maxEdgePx)
  ) {
    return undefined;
  }
  const requested = input.dpi / PDF_POINTS_PER_INCH;
  const longEdge = Math.max(input.pageWidthPt, input.pageHeightPt) * requested;
  const scale =
    longEdge > input.maxEdgePx
      ? requested * (input.maxEdgePx / longEdge)
      : requested;
  return {
    scale,
    pixelWidth: pixelLength(input.pageWidthPt, scale),
    pixelHeight: pixelLength(input.pageHeightPt, scale),
  };
}

function pixelLength(pagePt: number, scale: number): number {
  return Math.max(1, Math.ceil(pagePt * scale - 1e-9));
}

function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}
