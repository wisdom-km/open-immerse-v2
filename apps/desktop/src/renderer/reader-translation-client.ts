import type { TranslationBlock, TranslationPort } from "@oi/feature-reader/ui";

type CommandResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: string } };

type TranslationOi = {
  readonly translation: {
    getBlocks(input: {
      readonly documentId: string;
      readonly sourceBlockIds?: readonly string[];
    }): Promise<CommandResult<readonly TranslationBlock[]>>;
    startDocument(input: {
      readonly documentId: string;
    }): Promise<CommandResult<{ readonly jobId: string }>>;
    cancelDocument(input: {
      readonly jobId: string;
    }): Promise<CommandResult<{ readonly jobId: string }>>;
    retranslateBlock(input: {
      readonly documentId: string;
      readonly sourceBlockId: string;
    }): Promise<CommandResult<{ readonly version: number }>>;
    onProgress: TranslationPort["onProgress"];
    onBlockChanged: TranslationPort["onBlockChanged"];
  };
};

export function desktopTranslationPort(): TranslationPort {
  return {
    async getBlocks(input) {
      const result = await translationOi().getBlocks(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true, blocks: result.value };
    },
    async startDocument(input) {
      const result = await translationOi().startDocument(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true, jobId: result.value.jobId };
    },
    async cancelDocument(input) {
      const result = await translationOi().cancelDocument(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true };
    },
    async retranslateBlock(input) {
      const result = await translationOi().retranslateBlock(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true };
    },
    onProgress(listener) {
      return translationOi().onProgress(listener);
    },
    onBlockChanged(listener) {
      return translationOi().onBlockChanged(listener);
    },
  };
}

function translationOi(): TranslationOi["translation"] {
  return (window as unknown as { readonly oi: TranslationOi }).oi.translation;
}
