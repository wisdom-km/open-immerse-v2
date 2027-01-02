import type { Result } from "@oi/kernel";

import type { QaUseCaseError } from "../errors.js";
import type { QaRuntime } from "../qa-runtime.js";
import type { QaUseCaseDeps } from "../use-case-deps.js";

export type CancelAsk = (
  jobId: string,
) => Promise<Result<{ jobId: string }, QaUseCaseError>>;

export function createCancelAsk(
  deps: QaUseCaseDeps,
  runtime: QaRuntime,
): CancelAsk {
  return (jobId) => {
    const running = runtime.running.get(jobId);
    const job = deps.store.readJob(jobId);
    if (running === undefined && job === undefined) {
      return Promise.resolve({ ok: false, error: { code: "not_found" } });
    }
    if (running !== undefined) {
      running.cancel.aborted = true;
    }
    return Promise.resolve({ ok: true, value: { jobId } });
  };
}
