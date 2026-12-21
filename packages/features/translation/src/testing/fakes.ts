import type { GlossaryEntry } from "../domain/glossary.js";
import type { GlossaryProvider } from "../application/ports/glossary-provider.js";
import type { TranslationClock } from "../application/ports/translation-clock.js";
import type { TranslationDelay } from "../application/ports/translation-delay.js";

export function createFixedClock(
  iso = "2026-12-20T12:00:00.000Z",
): TranslationClock {
  return { nowIso: () => iso };
}

export function createImmediateDelay(): TranslationDelay & { waits: number[] } {
  const waits: number[] = [];
  return {
    waits,
    wait(delayMs) {
      waits.push(delayMs);
      return Promise.resolve();
    },
  };
}

export function createEmptyGlossary(
  entries: readonly GlossaryEntry[] = [],
): GlossaryProvider {
  return {
    entriesFor() {
      return Promise.resolve(entries);
    },
  };
}
