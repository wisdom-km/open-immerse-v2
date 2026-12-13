import { lstatSync, readdirSync, watch, type FSWatcher } from "node:fs";
import path from "node:path";

import type { WatchNotice } from "../domain/watch-debounce.js";
import type { FileWatcher } from "../application/ports/file-watcher.js";

export type FilePathLookup = (fileId: string) => string | undefined;

type FileIdentity = {
  readonly dev: number;
  readonly ino: number;
};

type ArmedWatch = {
  readonly filePath: string;
  readonly directory: string;
  readonly baseName: string;
  readonly onEvent: (event: WatchNotice) => void;
  identity: FileIdentity | null;
  watcher: FSWatcher | null;
  stopped: boolean;
  rearmed: boolean;
  arming: boolean;
};

/**
 * 监视父目录，不监视文件 inode。
 * 编辑器先写临时文件再替换原文件时，目录监视还在，后续修改仍会送达。
 */
export function createNodeFileWatcher(lookup: FilePathLookup): FileWatcher {
  const watches = new Map<string, ArmedWatch>();
  return {
    watch(fileId, onEvent) {
      stop(watches, fileId);
      const armed = arm(lookup, fileId, onEvent);
      if (armed !== null) {
        watches.set(fileId, armed);
      }
    },
    unwatch(fileId) {
      stop(watches, fileId);
    },
  };
}

function arm(
  lookup: FilePathLookup,
  fileId: string,
  onEvent: (event: WatchNotice) => void,
): ArmedWatch | null {
  const filePath = lookup(fileId);
  if (filePath === undefined || !path.isAbsolute(filePath)) {
    return null;
  }
  const armed: ArmedWatch = {
    filePath,
    directory: path.dirname(filePath),
    baseName: path.basename(filePath),
    onEvent,
    identity: readIdentity(filePath),
    watcher: null,
    stopped: false,
    rearmed: false,
    arming: false,
  };
  attach(armed);
  return armed;
}

function attach(armed: ArmedWatch): void {
  if (armed.stopped || armed.arming) {
    return;
  }
  armed.arming = true;
  try {
    closeWatcher(armed);
    const watcher = watch(armed.directory, (eventType, filename) => {
      onDirectoryEvent(armed, eventType, filename);
    });
    watcher.on("error", () => {
      recover(armed);
    });
    armed.watcher = watcher;
  } catch {
    armed.watcher = null;
  } finally {
    armed.arming = false;
  }
}

function recover(armed: ArmedWatch): void {
  if (armed.stopped || armed.rearmed) {
    return;
  }
  armed.rearmed = true;
  attach(armed);
}

function onDirectoryEvent(
  armed: ArmedWatch,
  eventType: string,
  filename: string | Buffer | null,
): void {
  if (armed.stopped || !namesTarget(filename, armed.baseName)) {
    return;
  }
  const info = readIdentity(armed.filePath);
  if (info !== null) {
    armed.identity = info;
    emit(armed, { change: "modified" });
    return;
  }
  if (eventType !== "rename" && eventType !== "change") {
    return;
  }
  const identity = armed.identity;
  if (identity !== null && sameEntryRemains(armed, identity)) {
    emit(armed, { change: "renamed" });
    return;
  }
  emit(armed, { change: "deleted" });
}

function namesTarget(
  filename: string | Buffer | null,
  baseName: string,
): boolean {
  if (filename === null) {
    return true;
  }
  const name =
    typeof filename === "string" ? filename : filename.toString("utf8");
  return name === baseName;
}

function sameEntryRemains(armed: ArmedWatch, identity: FileIdentity): boolean {
  let names: string[];
  try {
    names = readdirSync(armed.directory);
  } catch {
    return false;
  }
  for (const name of names) {
    if (name === armed.baseName) {
      continue;
    }
    const info = readIdentity(path.join(armed.directory, name));
    if (
      info !== null &&
      info.dev === identity.dev &&
      info.ino === identity.ino
    ) {
      return true;
    }
  }
  return false;
}

function readIdentity(filePath: string): FileIdentity | null {
  try {
    const info = lstatSync(filePath);
    return { dev: info.dev, ino: info.ino };
  } catch {
    return null;
  }
}

function emit(armed: ArmedWatch, notice: WatchNotice): void {
  if (armed.stopped) {
    return;
  }
  armed.onEvent(notice);
}

function stop(watches: Map<string, ArmedWatch>, fileId: string): void {
  const armed = watches.get(fileId);
  if (armed === undefined) {
    return;
  }
  armed.stopped = true;
  closeWatcher(armed);
  watches.delete(fileId);
}

function closeWatcher(armed: ArmedWatch): void {
  const watcher = armed.watcher;
  armed.watcher = null;
  if (watcher === null) {
    return;
  }
  try {
    watcher.close();
  } catch {
    return;
  }
}
