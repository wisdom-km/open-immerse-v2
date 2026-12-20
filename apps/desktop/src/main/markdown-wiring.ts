import { clearTimeout, setTimeout } from "node:timers";

import {
  createClose,
  createGetCapabilities,
  createListRecent,
  createNodeFileWatcher,
  createNodeMdFileReader,
  createOpenFile,
  createOpenSessions,
  createReadFile,
  createRemoveRecent,
  createSingleFileAssetRegistrar,
  createSqliteMdRecentStore,
  markdownMigrationsDirectory,
  type AssetRegistrar,
  type CloseFile,
  type GetCapabilities,
  type ListRecent,
  type MdFileReader,
  type OpenedMarkdownFile,
  type OpenFile,
  type OpenSessions,
  type PathPicker,
  type ReadFile,
  type RemoveRecent,
} from "@oi/feature-markdown/main";
import {
  readSliceMigrations,
  type AppStorage,
  type MigrationSource,
} from "@oi/platform-node";

import type { MarkdownFileEvent } from "./markdown-events.js";
import type {
  MarkdownAssetPort,
  MarkdownAssetRecord,
} from "./markdown-asset-protocol.js";

export type MarkdownHostLimits = {
  readonly maxBytes: number;
  readonly debounceMs: number;
  readonly hardMaxBytes?: number;
  readonly maxHeadings?: number;
};

/**
 * §4.5.6 的方案建议。装配时传入 adapters。
 * 这些数仍待定标，测试不把它们写成验收门槛。
 * hardMaxBytes 高于截断上限，只挡住极端超大文件；标题预算挡住标题密集文本。
 */
export function schemeMarkdownLimits(): MarkdownHostLimits {
  const maxBytes = 5 * 1024 * 1024;
  return {
    maxBytes,
    debounceMs: 300,
    hardMaxBytes: maxBytes * 8,
    maxHeadings: 4096,
  };
}

export function markdownMigrationSources(): readonly MigrationSource[] {
  const read = readSliceMigrations("markdown", markdownMigrationsDirectory());
  if (!read.ok) {
    return [];
  }
  return read.value;
}

export type MarkdownHost = {
  readonly openFile: OpenFile;
  readonly holdPick: (filePath: string) => void;
  readonly listRecent: ListRecent;
  readonly readFile: ReadFile;
  readonly close: CloseFile;
  readonly getCapabilities: GetCapabilities;
  readonly removeRecent: RemoveRecent;
  readonly pathFor: (fileId: string) => string | undefined;
  readonly pathForRecent: (recentId: string) => string | undefined;
  readonly lastOpened: () => OpenedMarkdownFile | null;
  readonly lookupAsset: MarkdownAssetPort;
  readonly closeHost: () => void;
};

export function createMarkdownHost(
  storage: AppStorage | null,
  limits: MarkdownHostLimits,
  onFileEvent: (event: MarkdownFileEvent) => void = ignoreFileEvent,
): MarkdownHost {
  if (storage === null) {
    return unavailableHost();
  }
  return liveHost(storage, limits, onFileEvent);
}

function ignoreFileEvent(): void {
  return undefined;
}

function liveHost(
  storage: AppStorage,
  limits: MarkdownHostLimits,
  onFileEvent: (event: MarkdownFileEvent) => void,
): MarkdownHost {
  const paths = new Map<string, string>();
  const known = new Set<string>();
  const held: { path: string | null } = { path: null };
  const opened: { current: OpenedMarkdownFile | null } = { current: null };
  const sessions = trackingSessions(createOpenSessions(), known, paths);
  const reader = rememberingReader(
    createNodeMdFileReader({
      maxBytes: limits.maxBytes,
      ...(limits.hardMaxBytes === undefined
        ? { hardMaxBytes: limits.maxBytes * 8 }
        : { hardMaxBytes: limits.hardMaxBytes }),
    }),
    paths,
  );
  const records = new Map<string, MarkdownAssetRecord>();
  const assets = rememberingRegistrar(
    createSingleFileAssetRegistrar(),
    records,
  );
  const recent = createSqliteMdRecentStore(storage);
  const signal = { aborted: false };
  const openFile = createOpenFile({
    reader,
    assets,
    sessions,
    maxBytes: limits.maxBytes,
    maxHeadings: limits.maxHeadings ?? 4096,
    signal,
    picker: slotPicker(held),
    recent,
    watcher: createNodeFileWatcher(
      (fileId) => sessions.lookup(fileId)?.path ?? paths.get(fileId),
    ),
    delay: timerDelay(),
    clock: { nowMs: () => Date.now() },
    debounceMs: limits.debounceMs,
    onFileEvent,
  });
  return {
    openFile(input) {
      return rememberOpened(openFile, opened, input);
    },
    holdPick(filePath) {
      held.path = filePath;
    },
    listRecent: createListRecent(recent),
    readFile: createReadFile({
      reader,
      assets,
      sessions,
      maxBytes: limits.maxBytes,
      maxHeadings: limits.maxHeadings ?? 4096,
      signal,
    }),
    close: createClose(sessions),
    getCapabilities: createGetCapabilities(),
    removeRecent: createRemoveRecent(recent),
    pathFor(fileId) {
      return sessions.lookup(fileId)?.path;
    },
    pathForRecent(recentId) {
      const resolved = recent.resolve(recentId);
      if (!resolved.ok) {
        return undefined;
      }
      return resolved.value;
    },
    lastOpened() {
      return opened.current;
    },
    lookupAsset(assetId) {
      return records.get(assetId);
    },
    closeHost() {
      records.clear();
      releaseKnown(sessions, known);
    },
  };
}

function rememberOpened(
  openFile: OpenFile,
  opened: { current: OpenedMarkdownFile | null },
  input: Parameters<OpenFile>[0],
): ReturnType<OpenFile> {
  return openFile(input).then((result) => {
    if (result.ok) {
      opened.current = result.value;
    }
    return result;
  });
}

function slotPicker(held: { path: string | null }): PathPicker {
  return {
    pick() {
      const filePath = held.path;
      held.path = null;
      if (filePath === null) {
        return Promise.resolve({ kind: "cancelled" });
      }
      return Promise.resolve({ kind: "chosen", filePath });
    },
  };
}

function rememberingRegistrar(
  registrar: AssetRegistrar,
  records: Map<string, MarkdownAssetRecord>,
): AssetRegistrar {
  return {
    register(input, signal) {
      return registrar.register(input, signal).then((result) => {
        if (result.ok) {
          records.set(result.value.assetId, {
            root: input.root,
            filePath: input.realPath,
          });
        }
        return result;
      });
    },
  };
}

function rememberingReader(
  reader: MdFileReader,
  paths: Map<string, string>,
): MdFileReader {
  return {
    readText(filePath, signal) {
      return reader.readText(filePath, signal).then((result) => {
        if (result.ok) {
          paths.set(result.value.fileId, filePath);
        }
        return result;
      });
    },
    resolveImage(root, relativePath, signal) {
      return reader.resolveImage(root, relativePath, signal);
    },
  };
}

function trackingSessions(
  sessions: OpenSessions,
  known: Set<string>,
  paths: Map<string, string>,
): OpenSessions {
  return {
    save(file) {
      known.add(file.fileId);
      sessions.save(file);
    },
    release(fileId) {
      sessions.release(fileId);
    },
    lookup(fileId) {
      return sessions.lookup(fileId);
    },
    close(fileId) {
      const result = sessions.close(fileId);
      known.delete(fileId);
      paths.delete(fileId);
      return result;
    },
  };
}

function releaseKnown(sessions: OpenSessions, known: Set<string>): void {
  for (const fileId of [...known]) {
    sessions.close(fileId);
  }
}

function timerDelay(): {
  after(ms: number, run: () => void | Promise<void>): { cancel(): void };
} {
  return {
    after(ms, run) {
      const timer = setTimeout(() => {
        void run();
      }, ms);
      return {
        cancel() {
          clearTimeout(timer);
        },
      };
    },
  };
}

function unavailableHost(): MarkdownHost {
  const openFile: OpenFile = () =>
    Promise.resolve({
      ok: false,
      error: { code: "not_found", message: "找不到文件" },
    });
  const denied = {
    ok: false as const,
    error: { code: "not_found" as const, message: "找不到文件" },
  };
  return {
    openFile,
    holdPick() {
      return undefined;
    },
    listRecent: () => ({ ok: true, value: [] }),
    readFile: () => Promise.resolve(denied),
    close: () => denied,
    getCapabilities: createGetCapabilities(),
    removeRecent: () => denied,
    pathFor() {
      return undefined;
    },
    pathForRecent() {
      return undefined;
    },
    lastOpened() {
      return null;
    },
    lookupAsset() {
      return undefined;
    },
    closeHost() {
      return undefined;
    },
  };
}
