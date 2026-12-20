import type {
  CanvasFactory,
  PageCanvasPort,
  PdfPagePort,
  PdfTextContentPort,
  PdfViewportPort,
} from "../../src/renderer/pdf-extract/pdf-extract-port.js";

const PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

export type FakeCanvas = PageCanvasPort & {
  readonly released: () => boolean;
  lastMime: string | undefined;
  lastQuality: number | undefined;
};

export function createFakeCanvasFactory(options?: {
  readonly context?: CanvasRenderingContext2D | null;
  readonly dataUrl?: string;
  readonly throwOnEncode?: boolean;
}): {
  readonly factory: CanvasFactory;
  readonly canvases: FakeCanvas[];
} {
  const canvases: FakeCanvas[] = [];
  return {
    canvases,
    factory: {
      create(width, height) {
        const canvas = fakeCanvas(width, height, options);
        canvases.push(canvas);
        return canvas;
      },
    },
  };
}

export function fakePage(input: {
  readonly width: number;
  readonly height: number;
  readonly rotation: 0 | 90 | 180 | 270;
  readonly items?: readonly unknown[];
  readonly render?: () => Promise<void>;
  readonly textError?: boolean;
}): PdfPagePort {
  return {
    rotate: input.rotation,
    getViewport(params) {
      return fakeViewport(
        input.width,
        input.height,
        input.rotation,
        params.scale,
      );
    },
    render() {
      return {
        promise:
          input.render === undefined ? Promise.resolve() : input.render(),
      };
    },
    getTextContent() {
      if (input.textError === true) {
        return Promise.reject(new Error("text"));
      }
      const content: PdfTextContentPort = { items: input.items ?? [] };
      return Promise.resolve(content);
    },
  };
}

export function textItem(input: {
  readonly str: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly fontName?: string;
  readonly hasEOL?: boolean;
  readonly dir?: string;
  readonly transform?: readonly number[];
}): Record<string, unknown> {
  return {
    str: input.str,
    dir: input.dir ?? "ltr",
    transform: input.transform ?? [
      input.height,
      0,
      0,
      input.height,
      input.x,
      input.y,
    ],
    width: input.width,
    height: input.height,
    fontName: input.fontName ?? "F1",
    hasEOL: input.hasEOL ?? false,
  };
}

export function fakeViewport(
  pageWidth: number,
  pageHeight: number,
  rotation: 0 | 90 | 180 | 270,
  scale: number,
): PdfViewportPort {
  const viewBox = [0, 0, pageWidth, pageHeight] as const;
  const transform = viewportTransform(viewBox, rotation, scale);
  const swapped = rotation === 90 || rotation === 270;
  return {
    width: (swapped ? pageHeight : pageWidth) * scale,
    height: (swapped ? pageWidth : pageHeight) * scale,
    rotation,
    convertToViewportPoint(x, y) {
      return applyTransform([x, y], transform);
    },
  };
}

function fakeCanvas(
  width: number,
  height: number,
  options:
    | {
        readonly context?: CanvasRenderingContext2D | null;
        readonly dataUrl?: string;
        readonly throwOnEncode?: boolean;
      }
    | undefined,
): FakeCanvas {
  const canvas: FakeCanvas = {
    width,
    height,
    lastMime: undefined,
    lastQuality: undefined,
    released() {
      return canvas.width === 0 && canvas.height === 0;
    },
    getContext() {
      if (options?.context === null) {
        return null;
      }
      return options?.context ?? stubContext();
    },
    toDataURL(type, quality) {
      canvas.lastMime = type;
      canvas.lastQuality = quality;
      if (options?.throwOnEncode === true) {
        throw new Error("encode");
      }
      return options?.dataUrl ?? PNG_DATA_URL;
    },
  };
  return canvas;
}

function stubContext(): CanvasRenderingContext2D {
  return {} as CanvasRenderingContext2D;
}

function viewportTransform(
  viewBox: readonly [number, number, number, number],
  rotation: 0 | 90 | 180 | 270,
  scale: number,
): readonly [number, number, number, number, number, number] {
  const centerX = (viewBox[2] + viewBox[0]) / 2;
  const centerY = (viewBox[3] + viewBox[1]) / 2;
  const rotate = rotationFactors(rotation);
  const swapped = rotate.a === 0;
  const offsetCanvasX = swapped
    ? Math.abs(centerY - viewBox[1]) * scale
    : Math.abs(centerX - viewBox[0]) * scale;
  const offsetCanvasY = swapped
    ? Math.abs(centerX - viewBox[0]) * scale
    : Math.abs(centerY - viewBox[1]) * scale;
  return [
    rotate.a * scale,
    rotate.b * scale,
    rotate.c * scale,
    rotate.d * scale,
    offsetCanvasX - rotate.a * scale * centerX - rotate.c * scale * centerY,
    offsetCanvasY - rotate.b * scale * centerX - rotate.d * scale * centerY,
  ];
}

function rotationFactors(rotation: 0 | 90 | 180 | 270): {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
} {
  if (rotation === 180) {
    return { a: -1, b: 0, c: 0, d: 1 };
  }
  if (rotation === 90) {
    return { a: 0, b: 1, c: 1, d: 0 };
  }
  if (rotation === 270) {
    return { a: 0, b: -1, c: -1, d: 0 };
  }
  return { a: 1, b: 0, c: 0, d: -1 };
}

function applyTransform(
  point: [number, number],
  matrix: readonly [number, number, number, number, number, number],
): [number, number] {
  return [
    matrix[0] * point[0] + matrix[2] * point[1] + matrix[4],
    matrix[1] * point[0] + matrix[3] * point[1] + matrix[5],
  ];
}
