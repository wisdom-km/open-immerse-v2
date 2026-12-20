export type HeadingSlugState = {
  readonly used: Set<string>;
  readonly nextSuffix: Map<string, number>;
};

export function createHeadingSlugState(): HeadingSlugState {
  return { used: new Set<string>(), nextSuffix: new Map<string, number>() };
}

export function headingSlug(text: string, state: HeadingSlugState): string {
  const base = slugOf(text);
  if (!state.used.has(base)) {
    state.used.add(base);
    state.nextSuffix.set(base, 2);
    return base;
  }
  return nextFree(base, state);
}

function slugOf(text: string): string {
  const dashed = text.trim().toLowerCase().replace(/\s+/g, "-");
  const cleaned = dashed.replace(/[^\p{L}\p{N}-]+/gu, "");
  const trimmed = cleaned.replace(/^-+|-+$/g, "");
  if (trimmed.length === 0) {
    return "section";
  }
  return trimmed;
}

function nextFree(base: string, state: HeadingSlugState): string {
  let suffix = state.nextSuffix.get(base) ?? 2;
  let candidate = base + "-" + String(suffix);
  while (state.used.has(candidate)) {
    suffix += 1;
    candidate = base + "-" + String(suffix);
  }
  state.used.add(candidate);
  state.nextSuffix.set(base, suffix + 1);
  return candidate;
}
