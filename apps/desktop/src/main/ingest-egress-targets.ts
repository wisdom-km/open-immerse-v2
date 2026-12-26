import type { AppStorage } from "@oi/platform-node";

import { readStoredBinding } from "./ai-binding-reader.js";
import type { PipelineDeps } from "./ingest-local-types.js";

export function ingestEgressTargets(
  storage: AppStorage,
): PipelineDeps["egressTargets"] {
  return {
    get recognition() {
      return targetOf(storage, "multimodal");
    },
    get translation() {
      return targetOf(storage, "translation");
    },
  };
}

function targetOf(
  storage: AppStorage,
  capability: "multimodal" | "translation",
): PipelineDeps["egressTargets"]["recognition"] {
  const binding = readStoredBinding(storage, capability);
  if (binding === null) {
    return {
      vendorId: "unconfigured",
      capability,
      host: "unconfigured.invalid",
    };
  }
  return {
    vendorId: binding.vendorId,
    capability,
    host: binding.allowedHosts[0] ?? hostOf(binding.baseUrl),
  };
}

function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return "unconfigured.invalid";
  }
}
