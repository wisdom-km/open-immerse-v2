import type { AiServiceBinding, AiServiceCapability } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import {
  bindingFromMetadata,
  classifyAiRecord,
} from "../../domain/ai-service-record.js";
import type { ParseRecordFailure } from "../../domain/parse-record-failure.js";
import type { AiServiceStore } from "../ports/ai-service-store.js";
import type { ParseSecretLookup } from "../ports/parse-secret-lookup.js";

export type GetAiService = (input: {
  readonly capability: AiServiceCapability;
}) => Result<AiServiceBinding | null, ParseRecordFailure>;

export function createGetAiService(deps: {
  readonly store: AiServiceStore;
  readonly secrets: ParseSecretLookup;
}): GetAiService {
  return (input) => readBinding(deps, input.capability);
}

function readBinding(
  deps: {
    readonly store: AiServiceStore;
    readonly secrets: ParseSecretLookup;
  },
  capability: AiServiceCapability,
): Result<AiServiceBinding | null, ParseRecordFailure> {
  const read = deps.store.readMetadata(capability);
  if (!read.ok) {
    return read;
  }
  const classified = classifyAiRecord(read.value, (slot) =>
    deps.secrets.lookup(slot),
  );
  if (!classified.ok) {
    return classified;
  }
  if (classified.value === "unconfigured" || read.value === null) {
    return { ok: true, value: null };
  }
  return { ok: true, value: bindingFromMetadata(read.value) };
}
