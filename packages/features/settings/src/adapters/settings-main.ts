import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import type { AppStorage } from "@oi/platform-node";

import type { EgressEvents } from "../application/ports/egress-events.js";
import type { ParseSecretStore } from "../application/ports/parse-secret-store.js";
import { createSettingsEgress } from "../application/settings-egress.js";
import { createGetAiService } from "../application/use-cases/get-ai-service.js";
import { createGetAiServiceStatus } from "../application/use-cases/get-ai-service-status.js";
import { createGetParseServiceStatus } from "../application/use-cases/get-parse-service-status.js";
import { createSaveAiService } from "../application/use-cases/save-ai-service.js";
import { createSaveParseService } from "../application/use-cases/save-parse-service.js";
import {
  createGetAiServiceHandler,
  createGetAiServiceStatusHandler,
  createSaveAiServiceHandler,
} from "./ai-service-handlers.js";
import { createGetParseCapabilitiesHandler } from "./get-parse-capabilities-handler.js";
import { createSaveParseServiceHandler } from "./parse-service-handlers.js";
import { createSqliteAiServiceStore } from "./sqlite-ai-service-store.js";
import { createSqliteEgressCatalog } from "./sqlite-egress-catalog.js";
import { createSqliteEgressStore } from "./sqlite-egress-store.js";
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

export function createSettingsAiHandlers(
  storage: AppStorage,
  secrets: ParseSecretStore,
) {
  const store = createSqliteAiServiceStore(storage);
  const save = createSaveAiService({ store, secrets });
  const status = createGetAiServiceStatus({ store, secrets });
  const read = createGetAiService({ store, secrets });
  return {
    saveAiService: createSaveAiServiceHandler({ save }),
    getAiServiceStatus: createGetAiServiceStatusHandler({ status }),
    getAiService: createGetAiServiceHandler({ read }),
  };
}

export function createSettingsEgressCore(
  storage: AppStorage,
  events: EgressEvents,
) {
  const ai = createSqliteAiServiceStore(storage);
  return createSettingsEgress({
    store: createSqliteEgressStore(storage),
    catalog: createSqliteEgressCatalog(ai),
    events: {
      consentRequired(payload) {
        events.consentRequired(payload);
      },
    },
    ids: {
      next() {
        return randomUUID();
      },
    },
    clock: {
      nowIso() {
        return new Date().toISOString();
      },
    },
  });
}
