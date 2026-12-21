import type { DocTerm } from "@oi/contracts";

import type { TermCandidate } from "./term-candidate.js";
import {
  normalizeSurface,
  normalizeTermKey,
  normalizeVariants,
  termIdFromSurface,
} from "./term-normalize.js";

function earlierOccurrence(
  left: DocTerm["firstOccurrence"],
  right: DocTerm["firstOccurrence"],
): DocTerm["firstOccurrence"] {
  if (left.page !== right.page) {
    return left.page < right.page ? left : right;
  }
  return left.blockId <= right.blockId ? left : right;
}

function mergeDomain(
  current: DocTerm["domain"],
  incoming: DocTerm["domain"],
): DocTerm["domain"] {
  if (current?.source === "user") {
    return current;
  }
  if (incoming?.source === "user") {
    return incoming;
  }
  return incoming ?? current;
}

function candidateToTerm(candidate: TermCandidate): DocTerm | undefined {
  const surface = normalizeSurface(candidate.surface);
  if (surface.length === 0 || candidate.page < 1) {
    return undefined;
  }
  if (candidate.blockId.length === 0 || candidate.sourceBlockId.length === 0) {
    return undefined;
  }
  const translation =
    candidate.translation === null
      ? null
      : normalizeSurface(candidate.translation);
  const definition =
    candidate.definitionText === null
      ? undefined
      : {
          page: candidate.page,
          blockId: candidate.blockId,
          text: normalizeSurface(candidate.definitionText),
        };
  const term: DocTerm = {
    termId: termIdFromSurface(surface),
    surface,
    variants: normalizeVariants(surface, candidate.variants),
    translation: translation === "" ? null : translation,
    keepOriginal: candidate.keepOriginal,
    firstOccurrence: {
      page: candidate.page,
      blockId: candidate.blockId,
      sourceBlockId: candidate.sourceBlockId,
    },
    occurrences: 1,
    inGlossary: false,
    domain: candidate.domain,
  };
  if (definition !== undefined && definition.text.length > 0) {
    return { ...term, definition };
  }
  return term;
}

function mergePair(left: DocTerm, right: DocTerm): DocTerm {
  const firstOccurrence = earlierOccurrence(
    left.firstOccurrence,
    right.firstOccurrence,
  );
  const variants = normalizeVariants(left.surface, [
    ...left.variants,
    right.surface,
    ...right.variants,
  ]);
  const merged: DocTerm = {
    termId: left.termId,
    surface: left.surface,
    variants,
    translation: left.translation ?? right.translation,
    keepOriginal: left.keepOriginal || right.keepOriginal,
    firstOccurrence,
    occurrences: left.occurrences + right.occurrences,
    inGlossary: left.inGlossary || right.inGlossary,
    domain: mergeDomain(left.domain, right.domain),
  };
  const definition = left.definition ?? right.definition;
  if (definition !== undefined) {
    return { ...merged, definition };
  }
  return merged;
}

/** 按规范化键合并候选；空 surface 丢弃。 */
export function dedupeTermCandidates(
  candidates: readonly TermCandidate[],
): DocTerm[] {
  const byKey = new Map<string, DocTerm>();
  for (const candidate of candidates) {
    const term = candidateToTerm(candidate);
    if (term === undefined) {
      continue;
    }
    const key = normalizeTermKey(term.surface);
    const existing = byKey.get(key);
    byKey.set(key, existing === undefined ? term : mergePair(existing, term));
  }
  return [...byKey.values()];
}

export function mergeDocTerms(
  existing: readonly DocTerm[],
  incoming: readonly DocTerm[],
): DocTerm[] {
  const byKey = new Map<string, DocTerm>();
  for (const term of existing) {
    byKey.set(normalizeTermKey(term.surface), term);
  }
  for (const term of incoming) {
    const key = normalizeTermKey(term.surface);
    const current = byKey.get(key);
    byKey.set(key, current === undefined ? term : mergePair(current, term));
  }
  return [...byKey.values()];
}
