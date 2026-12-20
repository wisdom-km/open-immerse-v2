import type { TranslationCancel } from "./translation-provider.js";

export type TranslationDelay = Readonly<{
  wait(delayMs: number, signal?: TranslationCancel): Promise<void>;
}>;
