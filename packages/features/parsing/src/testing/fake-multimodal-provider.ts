import type { Result } from "@oi/kernel";

import type {
  MultimodalProvider,
  MultimodalRecognizeRequest,
} from "../application/ports/multimodal-provider.js";
import type { ParseCancel } from "../application/ports/parse-cancel.js";
import {
  parsingFailure,
  type ParsingFailure,
} from "../domain/parsing-failure.js";

export type FakeMultimodalScript =
  | Readonly<{ ok: true; value: unknown }>
  | Readonly<{ ok: false; error: ParsingFailure }>;

export function createFakeMultimodalProvider(
  script: FakeMultimodalScript,
): MultimodalProvider & { calls: MultimodalRecognizeRequest[] } {
  const calls: MultimodalRecognizeRequest[] = [];
  return {
    calls,
    recognize(
      request: MultimodalRecognizeRequest,
      signal?: ParseCancel,
    ): Promise<Result<unknown, ParsingFailure>> {
      calls.push(request);
      if (signal?.aborted === true) {
        return Promise.resolve({
          ok: false,
          error: parsingFailure("cancelled"),
        });
      }
      if (!script.ok) {
        return Promise.resolve(script);
      }
      return Promise.resolve({ ok: true, value: script.value });
    },
  };
}
