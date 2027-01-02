import type { QaMainDeps } from "@oi/feature-qa/adapters";
import type { AppStorage } from "@oi/platform-node";

import { readAiSecret, readStoredBinding } from "./ai-binding-reader.js";
import { electronSecretCipher } from "./secret-cipher.js";

export function createQaConfig(storage: AppStorage): QaMainDeps["config"] {
  return {
    current() {
      const binding = readStoredBinding(storage, "qa");
      if (binding === null) {
        return undefined;
      }
      const secret = readAiSecret(
        storage.layout.secretsFile,
        electronSecretCipher(),
        binding.credentialSlot,
      );
      if (secret === undefined) {
        return undefined;
      }
      const host = binding.allowedHosts[0];
      if (host === undefined || host.length === 0) {
        return undefined;
      }
      return {
        vendorId: binding.vendorId,
        model: binding.modelId,
        host,
        vision: binding.capabilities.vision,
      };
    },
  };
}
