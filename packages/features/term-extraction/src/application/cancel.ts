import type { TermExtractionCancel } from "./ports/term-extraction-provider.js";

export function termExtractionCancelled(
  signal?: TermExtractionCancel,
): boolean {
  return signal?.aborted === true;
}
