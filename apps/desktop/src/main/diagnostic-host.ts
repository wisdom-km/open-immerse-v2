import { app, dialog, shell } from "electron";
import { platform } from "node:process";

import { revealDebugDirectory } from "@oi/feature-diagnostics/main";

import type { DiagnosticHost } from "./diagnostic-commands.js";

export function startDiagnostics(
  logger: DiagnosticHost["logger"],
  appDataDirectory: string,
): DiagnosticHost {
  return {
    logger,
    appDataDirectory,
    version: readVersion(),
    platform,
    chooseSavePath,
    revealDebugFolder() {
      return revealFolder(appDataDirectory);
    },
  };
}

function readVersion(): string {
  const read = app as { getVersion?: () => string };
  if (typeof read.getVersion !== "function") {
    return "0.0.0";
  }
  try {
    return read.getVersion();
  } catch {
    return "0.0.0";
  }
}

function chooseSavePath(): string | null {
  const selected = dialog.showSaveDialogSync({
    title: "导出诊断包",
    defaultPath: "open-immerse-diagnostics.json",
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (typeof selected !== "string" || selected.length === 0) {
    return null;
  }
  return selected;
}

function revealFolder(appDataDirectory: string): boolean {
  return revealDebugDirectory(appDataDirectory, (folder) => {
    shell.showItemInFolder(folder);
  });
}
