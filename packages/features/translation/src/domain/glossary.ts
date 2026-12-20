import { canonicalJson } from "./canonical.js";
import { sha256Hex } from "./sha256.js";
import { EMPTY_GLOSSARY_CANONICAL } from "./versions.js";

export type GlossaryEntry = Readonly<{
  source: string;
  target: string;
  note?: string;
}>;

function compareEntry(left: GlossaryEntry, right: GlossaryEntry): number {
  const source = left.source.localeCompare(right.source);
  if (source !== 0) {
    return source;
  }
  return left.target.localeCompare(right.target);
}

/** 只挑出本块原文里出现的条目。没有命中时返回空数组。 */
export function glossaryHitsForBlock(
  sourceText: string,
  entries: readonly GlossaryEntry[],
): readonly GlossaryEntry[] {
  return entries
    .filter(
      (entry) => entry.source.length > 0 && sourceText.includes(entry.source),
    )
    .slice()
    .sort(compareEntry);
}

/** 本块命中条目的摘要。没有命中时是固定值。 */
export function glossaryDigest(hits: readonly GlossaryEntry[]): string {
  if (hits.length === 0) {
    return sha256Hex(EMPTY_GLOSSARY_CANONICAL);
  }
  const normalized = hits.map((entry) => ({
    note: entry.note ?? "",
    source: entry.source,
    target: entry.target,
  }));
  return sha256Hex(canonicalJson(normalized));
}
