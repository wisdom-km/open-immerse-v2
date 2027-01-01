import type { DocTerm } from "@oi/contracts";

import {
  TERMS_COST_UNKNOWN,
  TERMS_KEEP_ORIGINAL,
  TERMS_UNTRANSLATED,
} from "./copy.js";

export function translationLabel(term: DocTerm): string {
  if (term.keepOriginal) {
    return TERMS_KEEP_ORIGINAL;
  }
  if (term.translation === null || term.translation === "") {
    return TERMS_UNTRANSLATED;
  }
  return term.translation;
}

export function moneyText(value: number | "unknown"): string {
  if (value === "unknown") {
    return TERMS_COST_UNKNOWN;
  }
  return String(value);
}

export function moneyOrDash(value: number | null): string {
  if (value === null) {
    return TERMS_COST_UNKNOWN;
  }
  return String(value);
}

export type GlossaryScopeFilter = "all" | "out" | "in";

export function matchesFilter(term: DocTerm, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === "") {
    return true;
  }
  if (term.surface.toLowerCase().includes(needle)) {
    return true;
  }
  const translation = term.translation;
  return translation !== null && translation.toLowerCase().includes(needle);
}

export function matchesScope(
  term: DocTerm,
  scope: GlossaryScopeFilter,
): boolean {
  if (scope === "in") {
    return term.inGlossary;
  }
  if (scope === "out") {
    return !term.inGlossary;
  }
  return true;
}
