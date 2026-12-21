import type { GlossaryEntry } from "@oi/contracts";

import { normalizeSurface } from "../domain/term-normalize.js";

export function normalizeGlossaryEntry(
  input: GlossaryEntry,
): GlossaryEntry | undefined {
  const source = normalizeSurface(input.source);
  const target = normalizeSurface(input.target);
  if (source.length === 0 || target.length === 0) {
    return undefined;
  }
  if (input.note === undefined) {
    return { source, target };
  }
  const note = input.note.trim();
  if (note.length === 0) {
    return { source, target };
  }
  return { source, target, note };
}
