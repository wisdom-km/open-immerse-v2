import type { TranslationBlock, TranslationPort } from "@oi/feature-reader/ui";

type TranslationApi = Window["oi"]["translation"];

const missing = { ok: false as const, code: "handler_threw" };
const noop = (): void => undefined;

export function desktopTranslationPort(): TranslationPort {
  return {
    async getBlocks(input) {
      const api = translationApi();
      if (api === undefined) {
        return missing;
      }
      const result = await api.getBlocks(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true, blocks: result.value as readonly TranslationBlock[] };
    },
    async startDocument(input) {
      const api = translationApi();
      if (api === undefined) {
        return missing;
      }
      const result = await api.startDocument(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true, jobId: result.value.jobId };
    },
    async cancelDocument(input) {
      const api = translationApi();
      if (api === undefined) {
        return missing;
      }
      const result = await api.cancelDocument(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true };
    },
    async retranslateBlock(input) {
      const api = translationApi();
      if (api === undefined) {
        return missing;
      }
      const result = await api.retranslateBlock(input);
      if (!result.ok) {
        return { ok: false, code: result.error.code };
      }
      return { ok: true };
    },
    onProgress(listener) {
      const api = translationApi();
      if (api === undefined) {
        return noop;
      }
      return api.onProgress(listener);
    },
    onBlockChanged(listener) {
      const api = translationApi();
      if (api === undefined) {
        return noop;
      }
      return api.onBlockChanged(listener);
    },
  };
}

function translationApi(): TranslationApi | undefined {
  const host = window as unknown as { oi?: Window["oi"] };
  return host.oi?.translation;
}
