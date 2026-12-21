const SPACE = /\s+/g;

export type NormalizedTermKey = string;

/** 术语键：去首尾空白、折叠内部空白、大小写不敏感。展示仍用原文 surface。 */
export function normalizeTermKey(surface: string): NormalizedTermKey {
  return surface.trim().replace(SPACE, " ").toLowerCase();
}

export function normalizeSurface(surface: string): string {
  return surface.trim().replace(SPACE, " ");
}

export function normalizeVariants(
  surface: string,
  variants: readonly string[],
): string[] {
  const seen = new Set<string>([normalizeTermKey(surface)]);
  const result: string[] = [];
  for (const variant of variants) {
    const cleaned = normalizeSurface(variant);
    if (cleaned.length === 0) {
      continue;
    }
    const key = normalizeTermKey(cleaned);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export function termIdFromSurface(surface: string): string {
  const key = normalizeTermKey(surface);
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `t_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
