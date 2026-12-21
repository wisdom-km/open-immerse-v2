import type { UsageReport } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type {
  TermExtractionCancel,
  TermExtractionProvider,
  TermExtractionProviderFailure,
  TermExtractionProviderRequest,
  TermExtractionProviderSuccess,
} from "../application/ports/term-extraction-provider.js";

export type FakeTermScript =
  | Readonly<{ ok: true; text: string; usage?: UsageReport }>
  | Readonly<{ ok: false; error: TermExtractionProviderFailure }>;

export function createFakeTermExtractionProvider(
  script:
    | FakeTermScript
    | ((
        request: TermExtractionProviderRequest,
      ) => FakeTermScript | Promise<FakeTermScript>),
): TermExtractionProvider & { calls: TermExtractionProviderRequest[] } {
  const calls: TermExtractionProviderRequest[] = [];
  return {
    calls,
    capabilities() {
      return { streaming: false, idempotent: false };
    },
    async extract(
      request: TermExtractionProviderRequest,
      signal?: TermExtractionCancel,
    ): Promise<
      Result<TermExtractionProviderSuccess, TermExtractionProviderFailure>
    > {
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
          usage: resolved.usage ?? { requests: 1, pages: 1, tokens: 8 },
        },
      };
    },
  };
}
