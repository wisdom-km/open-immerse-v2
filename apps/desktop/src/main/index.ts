import { app, session } from "electron";
import { existsSync } from "node:fs";
import { stderr } from "node:process";
import { fileURLToPath } from "node:url";

import { handleAppProtocol, registerAppScheme } from "./app-protocol.js";
import { startMainLogger } from "./composition-root.js";
import { resolveRendererRoot } from "./renderer-root.js";
import { runWhenReady } from "./run-when-ready.js";
import {
  blockUnlessAllowed,
  decideWebViewAttach,
} from "./security/navigation.js";
import {
  decidePermissionCheck,
  decidePermissionRequest,
} from "./security/permissions.js";
import { createViewMenuEpoch } from "./view-menu-epoch.js";
import { createMainWindow } from "./window.js";

registerAppScheme();

app.on("window-all-closed", () => {
  app.quit();
});

app.on("web-contents-created", (_event, contents) => {
  contents.on("will-attach-webview", (event) => {
    blockUnlessAllowed(decideWebViewAttach(), event);
  });
});

runWhenReady(app.whenReady(), startDesktop, reportReadyFailure);

export function startDesktop(): void {
  const packaged = packagedState(app);
  handleAppProtocol(
    resolveRendererRoot({
      isPackaged: packaged.isPackaged,
      mainFile: fileURLToPath(import.meta.url),
      appPath: packaged.appPath,
      existsSync,
    }),
  );
  denyPermissions();
  const epoch = createViewMenuEpoch();
  startMainLogger(epoch);
  createMainWindow(epoch);
}

function reportReadyFailure(error: unknown): void {
  const text =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  stderr.write(`${text}\n`);
}

function packagedState(electronApp: {
  readonly isPackaged?: boolean;
  getAppPath(): string;
}): { readonly isPackaged: boolean; readonly appPath: string } {
  if (electronApp.isPackaged === true) {
    return { isPackaged: true, appPath: electronApp.getAppPath() };
  }
  return { isPackaged: false, appPath: "" };
}

function denyPermissions(): void {
  session.defaultSession.setPermissionRequestHandler(
    (_contents, _permission, callback) => {
      callback(decidePermissionRequest());
    },
  );
  session.defaultSession.setPermissionCheckHandler(() =>
    decidePermissionCheck(),
  );
}
