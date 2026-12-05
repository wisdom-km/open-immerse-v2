import { existsSync } from "node:fs";
import path from "node:path";

import { DEBUG_LOG_DIRECTORY } from "@oi/kernel";

export function revealDebugDirectory(
  appDataDirectory: string,
  show: (folder: string) => void,
): boolean {
  const folder = path.join(appDataDirectory, DEBUG_LOG_DIRECTORY);
  if (!existsSync(folder)) {
    return false;
  }
  show(folder);
  return true;
}
