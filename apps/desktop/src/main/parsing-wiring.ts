import {
  createLlmMultimodalProvider,
  type LlmMultimodalProviderDeps,
  type MultimodalProvider,
} from "@oi/feature-parsing";

import { createParseJobIds, type ParseJobIds } from "./parse-job-ids.js";

export type JobScopedProviderFactory = (jobId: string) => MultimodalProvider;

/**
 * `createLlmMultimodalProvider` 在构造时固定 jobId。
 * 装配根按次派生，保证单次识别调用拥有独立 jobId。
 */
export function createJobScopedMultimodalProvider(input: {
  readonly createProvider: JobScopedProviderFactory;
  readonly jobIds?: ParseJobIds;
}): MultimodalProvider {
  const jobIds = input.jobIds ?? createParseJobIds();
  return {
    recognize(request, signal) {
      const provider = input.createProvider(jobIds.next());
      return provider.recognize(request, signal);
    },
  };
}

export function createPerCallLlmMultimodalProvider(
  deps: Omit<LlmMultimodalProviderDeps, "jobId">,
  jobIds: ParseJobIds = createParseJobIds(),
): MultimodalProvider {
  return createJobScopedMultimodalProvider({
    jobIds,
    createProvider(jobId) {
      return createLlmMultimodalProvider({
        ...deps,
        jobId: jobId as LlmMultimodalProviderDeps["jobId"],
      });
    },
  });
}
