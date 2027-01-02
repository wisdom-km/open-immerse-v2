import type { LibraryMain } from "@oi/feature-library/main";
import { createQaMain } from "@oi/feature-qa/adapters";
import type { AppStorage } from "@oi/platform-node";

import { createDesktopBudget } from "./budget-wiring.js";
import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { createQaConfig } from "./qa-config.js";
import { createQaDocuments } from "./qa-documents.js";
import { createQaEvents } from "./qa-events.js";
import { qaCommandHandlers, unavailableQaHandlers } from "./qa-ipc.js";
import { createLiveQaProvider } from "./qa-provider.js";
import type { SettingsEgressHost } from "./settings-egress-host.js";

export type QaHost = {
  readonly handlers: ReadonlyMap<string, IpcCommandHandler>;
  readonly close: () => void;
};

export function createQaHost(input: {
  readonly storage: AppStorage | null;
  readonly main: LibraryMain;
  readonly egress: SettingsEgressHost | undefined;
}): QaHost {
  if (input.storage === null || input.egress === undefined) {
    return {
      handlers: unavailableQaHandlers(),
      close() {
        return undefined;
      },
    };
  }
  const budget = createDesktopBudget(input.storage);
  const events = createQaEvents();
  const qa = createQaMain({
    storage: input.storage,
    documents: createQaDocuments(input.storage, input.main),
    config: createQaConfig(input.storage),
    provider: createLiveQaProvider({
      storage: input.storage,
      egress: input.egress,
      budget: budget.gate,
    }),
    budget: budget.gate,
    egress: {
      check(request) {
        return input.egress?.check(request) ?? Promise.resolve("refused");
      },
    },
    events,
  });
  return {
    handlers: qaCommandHandlers(qa),
    close() {
      events.release();
    },
  };
}

export function attachQaHandlers(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  qa: QaHost,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  for (const [channel, handler] of qa.handlers) {
    merged.set(channel, handler);
  }
  return merged;
}
