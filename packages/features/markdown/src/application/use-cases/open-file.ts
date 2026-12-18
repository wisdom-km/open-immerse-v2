import type { MdFileEvent, MdSource } from "@oi/contracts";
import type { Clock, Result } from "@oi/kernel";

import {
  mdFileFailure,
  type MdFileFailure,
} from "../../domain/md-file-failure.js";
import {
  baseName,
  markdownKind,
  parentBaseName,
} from "../../domain/md-file-kind.js";
import type { Delay } from "../ports/delay.js";
import type { FileWatcher } from "../ports/file-watcher.js";
import type { PathPicker } from "../ports/path-picker.js";
import type { RecentStore } from "../ports/recent-store.js";
import {
  readMarkdownPath,
  type LoadedMarkdown,
  type ReadFileDeps,
} from "./read-file.js";
import { startFileWatch } from "./start-file-watch.js";

export type OpenFileDeps = ReadFileDeps & {
  readonly picker: PathPicker;
  readonly recent: RecentStore;
  readonly watcher: FileWatcher;
  readonly delay: Delay;
  readonly clock: Clock;
  readonly debounceMs: number;
  readonly onFileEvent: (event: MdFileEvent) => void;
};

export type OpenFileInput =
  | { readonly kind: "dialog" }
  | { readonly kind: "recent"; readonly recentId: string }
  | { readonly kind: "dropped"; readonly path: string };

export type OpenedMarkdownFile = {
  readonly source: MdSource;
  readonly doc: LoadedMarkdown["doc"];
  readonly fileName: string;
  readonly title: string;
  readonly truncated: boolean;
  readonly links: LoadedMarkdown["links"];
  readonly images: LoadedMarkdown["images"];
};

export type OpenFile = (
  input: OpenFileInput,
) => Promise<Result<OpenedMarkdownFile, MdFileFailure>>;

export function createOpenFile(deps: OpenFileDeps): OpenFile {
  return (input) => openFile(deps, input);
}

async function openFile(
  deps: OpenFileDeps,
  input: OpenFileInput,
): Promise<Result<OpenedMarkdownFile, MdFileFailure>> {
  const path = await resolvePath(deps, input);
  if (!path.ok) {
    return path;
  }
  if (markdownKind(baseName(path.value)) !== "md") {
    return { ok: false, error: mdFileFailure("not_markdown") };
  }
  const loaded = await readMarkdownPath(deps, path.value);
  if (!loaded.ok) {
    return loaded;
  }
  const remembered = deps.recent.remember({
    path: path.value,
    fileName: baseName(path.value),
    folderName: parentBaseName(path.value),
  });
  if (!remembered.ok) {
    return remembered;
  }
  watchOpened(deps, path.value, loaded.value);
  return {
    ok: true,
    value: {
      source: { kind: "file", fileId: loaded.value.fileId },
      doc: loaded.value.doc,
      fileName: loaded.value.fileName,
      title: loaded.value.title,
      truncated: loaded.value.truncated,
      links: loaded.value.links,
      images: loaded.value.images,
    },
  };
}

async function resolvePath(
  deps: OpenFileDeps,
  input: OpenFileInput,
): Promise<Result<string, MdFileFailure>> {
  if (deps.signal.aborted) {
    return { ok: false, error: mdFileFailure("cancelled") };
  }
  if (input.kind === "dropped") {
    return { ok: true, value: input.path };
  }
  if (input.kind === "recent") {
    return deps.recent.resolve(input.recentId);
  }
  const picked = await deps.picker.pick(deps.signal);
  if (picked.kind === "cancelled") {
    return { ok: false, error: mdFileFailure("cancelled") };
  }
  return { ok: true, value: picked.filePath };
}

function watchOpened(
  deps: OpenFileDeps,
  path: string,
  loaded: LoadedMarkdown,
): void {
  const fileId = loaded.fileId;
  deps.sessions.release(fileId);
  const stop = startFileWatch({
    fileId,
    watcher: deps.watcher,
    delay: deps.delay,
    clock: deps.clock,
    debounceMs: deps.debounceMs,
    currentRevision: () => deps.sessions.lookup(fileId)?.revision ?? "",
    reload: () => reloadOpened(deps, fileId),
    publish: deps.onFileEvent,
  });
  deps.sessions.save({ fileId, path, revision: loaded.doc.revision, stop });
}

async function reloadOpened(
  deps: OpenFileDeps,
  fileId: string,
): Promise<string | null> {
  const live = deps.sessions.lookup(fileId);
  if (live === undefined) {
    return null;
  }
  const loaded = await readMarkdownPath(deps, live.path);
  if (!loaded.ok || loaded.value.doc.revision === live.revision) {
    return null;
  }
  live.revision = loaded.value.doc.revision;
  return live.revision;
}
