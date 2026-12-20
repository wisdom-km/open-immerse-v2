import type { AiServiceCapability } from "@oi/contracts";

import type { AiServiceStore } from "../application/ports/ai-service-store.js";
import type { AiServiceMetadata } from "../domain/ai-service-record.js";
import { saveParseFailure } from "../domain/save-parse-failure.js";

export function createMemoryAiServiceStore(): AiServiceStore & {
  readonly row: (capability: AiServiceCapability) => AiServiceMetadata | null;
  failNextWrite(): void;
} {
  const rows = new Map<AiServiceCapability, AiServiceMetadata>();
  let failWrite = false;
  return {
    readMetadata(capability) {
      return { ok: true, value: rows.get(capability) ?? null };
    },
    writeMetadata(metadata) {
      if (failWrite) {
        failWrite = false;
        return { ok: false, error: saveParseFailure("save_failed") };
      }
      rows.set(metadata.capability, metadata);
      return { ok: true, value: undefined };
    },
    listMetadata() {
      return { ok: true, value: [...rows.values()] };
    },
    row(capability) {
      return rows.get(capability) ?? null;
    },
    failNextWrite() {
      failWrite = true;
    },
  };
}
