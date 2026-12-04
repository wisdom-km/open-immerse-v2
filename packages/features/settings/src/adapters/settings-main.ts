import { fileURLToPath } from "node:url";

import type { AppStorage } from "@oi/platform-node";

import type { ParseSecretStore } from "../application/ports/parse-secret-store.js";
import { createGetParseServiceStatus } from "../application/use-cases/get-parse-service-status.js";
import { createSaveParseService } from "../application/use-cases/save-parse-service.js";
import { createGetParseCapabilitiesHandler } from "./get-parse-capabilities-handler.js";
import { createSaveParseServiceHandler } from "./parse-service-handlers.js";
import { createSqliteParseServiceStore } from "./sqlite-parse-service-store.js";

export { createFileSecretStore } from "./file-secret-store.js";
export type { SecretCipher } from "./file-secret-store.js";
export { createUnavailableSecretLookup } from "./unavailable-secret-lookup.js";

export function settingsMigrationsDirectory(): string {
  return fileURLToPath(new URL("../../migrations", import.meta.url));
}

export function createSettingsParseHandlers(
  storage: AppStorage,
  secrets: ParseSecretStore,
) {
  const store = createSqliteParseServiceStore(storage);
  const status = createGetParseServiceStatus({ store, secrets });
  const save = createSaveParseService({ store, secrets });
  const read = createGetParseCapabilitiesHandler({ status });
  const write = createSaveParseServiceHandler({ save });
  return {
    getParseCapabilities: () => read({}),
    getParseServiceStatus: () => read({}),
    saveParseService: (input: unknown) => write(input),
  };
}
