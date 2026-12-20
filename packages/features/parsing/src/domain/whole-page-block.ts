import type {
  NormalizedBBox,
  WholePageBlock,
  WholePageBlockKind,
} from "@oi/contracts";

const KINDS: ReadonlySet<string> = new Set([
  "paragraph",
  "heading",
  "formula_inline",
  "formula_display",
  "figure",
  "table",
  "caption",
  "other",
]);

const KIND_ALIASES: Readonly<Record<string, WholePageBlockKind>> = {
  text: "paragraph",
  para: "paragraph",
  title: "heading",
  formula: "formula_display",
  equation: "formula_display",
  image: "figure",
  fig: "figure",
};

export function normalizeWholePageBlock(
  raw: unknown,
  fallbackId: string,
): WholePageBlock | null {
  if (!isRecord(raw)) {
    return null;
  }
  const kind = normalizeKind(raw.kind);
  const text = normalizeOptionalText(raw.text);
  const latex = normalizeOptionalText(raw.latex);
  if (kind === null) {
    return null;
  }
  if (!blockHasContent(kind, text, latex)) {
    return null;
  }
  return {
    blockId: normalizeBlockId(raw.blockId, fallbackId),
    kind,
    text,
    latex,
    bbox: normalizeBBox(raw.bbox),
  };
}

function normalizeKind(value: unknown): WholePageBlockKind | null {
  if (typeof value !== "string") {
    return "other";
  }
  const key = value.trim().toLowerCase();
  if (KINDS.has(key)) {
    return key as WholePageBlockKind;
  }
  return KIND_ALIASES[key] ?? "other";
}

function normalizeOptionalText(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function blockHasContent(
  kind: WholePageBlockKind,
  text: string | null,
  latex: string | null,
): boolean {
  if (kind === "figure" || kind === "table") {
    return true;
  }
  return text !== null || latex !== null;
}

function normalizeBlockId(value: unknown, fallbackId: string): string {
  if (typeof value !== "string") {
    return fallbackId;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? fallbackId : trimmed;
}

export function normalizeBBox(value: unknown): NormalizedBBox | null {
  if (!isRecord(value)) {
    return null;
  }
  const x = asUnit(value.x);
  const y = asUnit(value.y);
  const width = asUnit(value.width);
  const height = asUnit(value.height);
  if (x === null || y === null || width === null || height === null) {
    return null;
  }
  if (width === 0 || height === 0) {
    return null;
  }
  if (x + width > 1 || y + height > 1) {
    return clampBox(x, y, width, height);
  }
  return { x, y, width, height };
}

function clampBox(
  x: number,
  y: number,
  width: number,
  height: number,
): NormalizedBBox | null {
  const right = Math.min(1, x + width);
  const bottom = Math.min(1, y + height);
  const nextWidth = right - x;
  const nextHeight = bottom - y;
  if (nextWidth <= 0 || nextHeight <= 0) {
    return null;
  }
  return { x, y, width: nextWidth, height: nextHeight };
}

function asUnit(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  if (value < 0 || value > 1) {
    return null;
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
