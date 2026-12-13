import type { Result } from "@oi/kernel";

import {
  mdFileFailure,
  type MdFileFailure,
} from "../domain/md-file-failure.js";
import type {
  AssetRegisterInput,
  AssetRegistrar,
} from "../application/ports/asset-registrar.js";
import type { MdReadSignal } from "../application/ports/md-read-signal.js";

export function createFakeAssetRegistrar(): AssetRegistrar & {
  readonly contentReads: () => number;
} {
  const counts = { reads: 0 };
  return {
    contentReads: () => counts.reads,
    async register(_input: AssetRegisterInput, signal: MdReadSignal) {
      return register(counts, signal);
    },
  };
}

function register(
  counts: { reads: number },
  signal: MdReadSignal,
): Promise<Result<{ readonly assetId: string }, MdFileFailure>> {
  if (signal.aborted) {
    return Promise.resolve({
      ok: false,
      error: mdFileFailure("cancelled"),
    });
  }
  counts.reads += 1;
  return Promise.resolve({
    ok: true,
    value: { assetId: `asset-${String(counts.reads)}` },
  });
}
