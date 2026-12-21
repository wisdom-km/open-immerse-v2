import type { UsageReport } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type {
  TranslationCancel,
  TranslationProvider,
  TranslationProviderFailure,
  TranslationProviderRequest,
  TranslationProviderSuccess,
} from "../application/ports/translation-provider.js";

export type FakeTranslationScript =
  | Readonly<{ ok: true; text: string; usage?: UsageReport }>
  | Readonly<{ ok: false; error: TranslationProviderFailure }>;

export type FakeTranslationProviderOptions = Readonly<{
  idempotent?: boolean;
}>;

export function createFakeTranslationProvider(
  script:
    | FakeTranslationScript
    | ((
        request: TranslationProviderRequest,
      ) => FakeTranslationScript | Promise<FakeTranslationScript>),
  options?: FakeTranslationProviderOptions,
): TranslationProvider & {
  calls: TranslationProviderRequest[];
} {
  const calls: TranslationProviderRequest[] = [];
  const idempotent = options?.idempotent === true;
  return {
    calls,
    capabilities() {
      return { streaming: false, idempotent, contextTokens: 8192 };
    },
    async translate(
      request: TranslationProviderRequest,
      signal?: TranslationCancel,
    ): Promise<Result<TranslationProviderSuccess, TranslationProviderFailure>> {
      calls.push(request);
      if (signal?.aborted === true) {
        return {
          ok: false,
          error: { kind: "cancelled", retryable: false, retryAfterMs: null },
        };
      }
      const resolved =
        typeof script === "function" ? await script(request) : script;
      if (!resolved.ok) {
        return { ok: false, error: resolved.error };
      }
      return {
        ok: true,
        value: {
          text: resolved.text,
          usage: resolved.usage ?? { requests: 1, pages: 0, tokens: 8 },
        },
      };
    },
  };
}
