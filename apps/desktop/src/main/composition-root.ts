import { app } from "electron";
import { stderr } from "node:process";

import { createFileLogger } from "@oi/platform-node";

import { startDiagnostics } from "./diagnostic-host.js";
import { wireIpc } from "./ipc/wire-ipc.js";
import { wireInternalIpc } from "./internal-ipc-wiring.js";
import { startLibrary } from "./library-wiring.js";
import type { ViewMenuEpoch } from "./view-menu-epoch.js";

const processLogger: {
  current: ReturnType<typeof createFileLogger> | undefined;
} = { current: undefined };

export function startMainLogger(epoch?: ViewMenuEpoch): void {
  const dataRoot = app.getPath("userData");
  const logger = createFileLogger({
    appDataDirectory: dataRoot,
    clock: { nowMs: () => Date.now() },
  });
  processLogger.current = logger;
  const handlers = startLibrary(
    dataRoot,
    undefined,
    epoch,
    startDiagnostics(logger, dataRoot),
  );
  wireIpc({
    handlers,
    logOversize: (record) => {
      processLogger.current?.log(record);
    },
    logHandlerThrew: (record) => {
      stderr.write(`${JSON.stringify(record)}\n`);
    },
  });
  wireInternalIpc({ handlers });
}
