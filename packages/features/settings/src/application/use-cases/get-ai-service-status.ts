import type { AiServiceCapability, AiServiceStatus } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import {
  aiServiceStatus,
  classifyAiRecord,
} from "../../domain/ai-service-record.js";
import type { ParseRecordFailure } from "../../domain/parse-record-failure.js";
import type { AiServiceStore } from "../ports/ai-service-store.js";
import type { ParseSecretLookup } from "../ports/parse-secret-lookup.js";

export type GetAiServiceStatus = (
  input: Record<string, never>,
) => Result<AiServiceStatus, ParseRecordFailure>;

export function createGetAiServiceStatus(deps: {
  readonly store: AiServiceStore;
  readonly secrets: ParseSecretLookup;
}): GetAiServiceStatus {
  return () => readStatus(deps);
}

function readStatus(deps: {
  readonly store: AiServiceStore;
  readonly secrets: ParseSecretLookup;
}): Result<AiServiceStatus, ParseRecordFailure> {
  const multimodal = readOne(deps, "multimodal");
  if (!multimodal.ok) {
    return multimodal;
  }
  const translation = readOne(deps, "translation");
  if (!translation.ok) {
    return translation;
  }
  const termExtraction = readOne(deps, "term-extraction");
  if (!termExtraction.ok) {
    return termExtraction;
  }
  const qa = readOne(deps, "qa");
  if (!qa.ok) {
    return qa;
  }
  return {
    ok: true,
    value: aiServiceStatus({
      multimodal: multimodal.value,
      translation: translation.value,
      termExtraction: termExtraction.value,
      qa: qa.value,
    }),
  };
}

function readOne(
  deps: {
    readonly store: AiServiceStore;
    readonly secrets: ParseSecretLookup;
  },
  capability: AiServiceCapability,
): Result<"configured" | "unconfigured", ParseRecordFailure> {
  const read = deps.store.readMetadata(capability);
  if (!read.ok) {
    return read;
  }
  return classifyAiRecord(read.value, (slot) => deps.secrets.lookup(slot));
}
