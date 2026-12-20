import type { AiServiceCapability } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { AiServiceMetadata } from "../../domain/ai-service-record.js";
import type { ParseRecordFailure } from "../../domain/parse-record-failure.js";
import type { SaveParseFailure } from "../../domain/save-parse-failure.js";

export type AiServiceStore = {
  readMetadata(
    capability: AiServiceCapability,
  ): Result<AiServiceMetadata | null, ParseRecordFailure>;
  writeMetadata(
    metadata: AiServiceMetadata,
  ): Result<undefined, SaveParseFailure>;
  listMetadata(): Result<readonly AiServiceMetadata[], ParseRecordFailure>;
};
