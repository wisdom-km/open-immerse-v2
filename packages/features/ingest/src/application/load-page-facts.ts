import type { Result } from "@oi/kernel";

import type { PageWorkFacts } from "../domain/ingest-steps.js";
import type { PipelineDeps } from "./pipeline-deps.js";
import type { IngestPortFailure } from "./ports/ingest-port-failure.js";

export function loadPageFacts(
  deps: PipelineDeps,
  documentId: string,
  page: number,
): Result<PageWorkFacts, IngestPortFailure> {
  const stored = deps.facts.read(documentId, page);
  if (!stored.ok) {
    return stored;
  }
  const adopted = deps.adopter.readAdopted(documentId, page);
  if (!adopted.ok) {
    return adopted;
  }
  if (adopted.value === null) {
    return stored;
  }
  const translation = deps.translator.status({
    documentId,
    revisionId: adopted.value.revisionId,
  });
  if (!translation.ok) {
    return translation;
  }
  return {
    ok: true,
    value: {
      ...stored.value,
      page,
      recognized: true,
      adopted: true,
      translationComplete: translation.value.complete,
      translationFailed: translation.value.failed,
      translationRetryable: translation.value.retryable,
    },
  };
}
