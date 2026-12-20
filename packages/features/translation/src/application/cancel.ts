import type { TranslationCancel } from "./ports/translation-provider.js";

export function translationCancelled(signal?: TranslationCancel): boolean {
  return signal?.aborted === true;
}
