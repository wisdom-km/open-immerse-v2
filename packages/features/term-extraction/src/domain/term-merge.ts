import type { DocTerm, GlossaryEntry, TermDomain } from "@oi/contracts";

import { normalizeTermKey } from "./term-normalize.js";

export type LayeredGlossaryEntry = GlossaryEntry &
  Readonly<{
    scope: "document" | "library";
  }>;

/**
 * 两层术语表冲突：文献库级覆盖论文级。
 * 用户改过的 domain.source = user 不被后续抽取覆盖。
 */
export function resolveGlossaryConflict(
  documentEntries: readonly GlossaryEntry[],
  libraryEntries: readonly GlossaryEntry[],
): GlossaryEntry[] {
  const byKey = new Map<string, GlossaryEntry>();
  for (const entry of documentEntries) {
    byKey.set(normalizeTermKey(entry.source), entry);
  }
  for (const entry of libraryEntries) {
    byKey.set(normalizeTermKey(entry.source), entry);
  }
  return [...byKey.values()].sort((left, right) =>
    left.source.localeCompare(right.source),
  );
}

export function sortLayeredGlossary(
  entries: readonly LayeredGlossaryEntry[],
): LayeredGlossaryEntry[] {
  return [...entries].sort((left, right) => {
    if (left.scope !== right.scope) {
      return left.scope === "library" ? -1 : 1;
    }
    return left.source.localeCompare(right.source);
  });
}

export function markGlossaryHits(
  terms: readonly DocTerm[],
  glossary: readonly GlossaryEntry[],
): DocTerm[] {
  const keys = new Set(glossary.map((entry) => normalizeTermKey(entry.source)));
  return terms.map((term) => ({
    ...term,
    inGlossary: keys.has(normalizeTermKey(term.surface)),
  }));
}

export function preserveUserDomain(
  previous: TermDomain | null,
  incoming: TermDomain | null,
): TermDomain | null {
  if (previous?.source === "user") {
    return previous;
  }
  return incoming ?? previous;
}

export function applyGlossaryTranslations(
  terms: readonly DocTerm[],
  glossary: readonly GlossaryEntry[],
): DocTerm[] {
  const byKey = new Map(
    glossary.map((entry) => [normalizeTermKey(entry.source), entry]),
  );
  return terms.map((term) => {
    const hit = byKey.get(normalizeTermKey(term.surface));
    if (hit === undefined) {
      return term;
    }
    return {
      ...term,
      translation: hit.target,
      inGlossary: true,
    };
  });
}
