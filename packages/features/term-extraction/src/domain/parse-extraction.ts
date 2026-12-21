import type { TermDomain } from "@oi/contracts";

import type { TermCandidate } from "./term-candidate.js";

type RawTerm = {
  surface?: unknown;
  variants?: unknown;
  translation?: unknown;
  keepOriginal?: unknown;
  blockId?: unknown;
  sourceBlockId?: unknown;
  definitionText?: unknown;
  domainId?: unknown;
  domainName?: unknown;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function asVariants(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    const text = asString(item);
    return text === null ? [] : [text];
  });
}

function asDomain(raw: RawTerm): TermDomain | null {
  const id = asString(raw.domainId);
  const name = asString(raw.domainName);
  if (id === null || name === null) {
    return null;
  }
  return { id, name, source: "llm" };
}

function parseOne(
  raw: RawTerm,
  page: number,
  fallbackBlockId: string,
): TermCandidate | undefined {
  const surface = asString(raw.surface);
  if (surface === null) {
    return undefined;
  }
  const blockId = asString(raw.blockId) ?? fallbackBlockId;
  const sourceBlockId = asString(raw.sourceBlockId) ?? blockId;
  const translation =
    raw.translation === null ? null : asString(raw.translation);
  return {
    surface,
    variants: asVariants(raw.variants),
    translation,
    keepOriginal: raw.keepOriginal === true,
    page,
    blockId,
    sourceBlockId,
    definitionText: asString(raw.definitionText),
    domain: asDomain(raw),
  };
}

/** 解析模型 JSON。不合格条目丢弃，整页无法解析则失败。 */
export function parseExtractionOutput(
  text: string,
  page: number,
  fallbackBlockId: string,
): TermCandidate[] | undefined {
  const trimmed = text.trim();
  const jsonText = unwrapFence(trimmed);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    return undefined;
  }
  const list = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed["terms"])
      ? parsed["terms"]
      : undefined;
  if (list === undefined) {
    return undefined;
  }
  return list.flatMap((item) => {
    if (!isRecord(item)) {
      return [];
    }
    const candidate = parseOne(item, page, fallbackBlockId);
    return candidate === undefined ? [] : [candidate];
  });
}

function unwrapFence(text: string): string {
  if (!text.startsWith("```")) {
    return text;
  }
  const firstBreak = text.indexOf("\n");
  const lastFence = text.lastIndexOf("```");
  if (firstBreak === -1 || lastFence <= firstBreak) {
    return text;
  }
  return text.slice(firstBreak + 1, lastFence).trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
