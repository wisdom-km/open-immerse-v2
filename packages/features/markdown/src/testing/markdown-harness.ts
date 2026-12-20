import type { MdFileEvent } from "@oi/contracts";

import type { MdFileCode } from "../domain/md-file-failure.js";
import type { OpenFileDeps } from "../application/use-cases/open-file.js";
import { createOpenSessions } from "../application/open-sessions.js";
import { createFakeAssetRegistrar } from "./fake-asset-registrar.js";
import { createFakeDelay, createManualClock } from "./fake-delay.js";
import { createFakeFileWatcher } from "./fake-file-watcher.js";
import {
  createFakeMdFileReader,
  type FakeFileSpec,
  type FakeImageSpec,
} from "./fake-md-file-reader.js";
import { createFakePathPicker } from "./fake-path-picker.js";
import { createFakeRecentStore } from "./fake-recent-store.js";

const NOT_CANCELLED = { aborted: false } as const;

export type MarkdownHarnessOptions = {
  readonly path?: string;
  readonly text?: string;
  readonly fileId?: string;
  readonly fileError?: MdFileCode;
  readonly maxBytes?: number;
  readonly maxHeadings?: number;
  readonly debounceMs?: number;
  readonly images?: Readonly<Record<string, FakeImageSpec>>;
  readonly signal?: { readonly aborted: boolean };
};

export function createMarkdownHarness(options?: MarkdownHarnessOptions) {
  const path = options?.path ?? "/secret/root/note.md";
  const reader = createFakeMdFileReader(readerOptions(path, options));
  const watcher = createFakeFileWatcher();
  const recent = createFakeRecentStore();
  const assets = createFakeAssetRegistrar();
  const delay = createFakeDelay();
  const clock = createManualClock();
  const picker = createFakePathPicker({ kind: "chosen", filePath: path });
  const events: MdFileEvent[] = [];
  const deps: OpenFileDeps = {
    reader,
    assets,
    sessions: createOpenSessions(),
    maxBytes: options?.maxBytes ?? 1024,
    ...(options?.maxHeadings === undefined
      ? {}
      : { maxHeadings: options.maxHeadings }),
    signal: options?.signal ?? NOT_CANCELLED,
    picker,
    recent,
    watcher,
    delay,
    clock,
    debounceMs: options?.debounceMs ?? 20,
    onFileEvent(event) {
      events.push(event);
    },
  };
  return {
    deps,
    reader,
    watcher,
    recent,
    assets,
    delay,
    clock,
    picker,
    events,
    path,
  };
}

function readerOptions(
  path: string,
  options: MarkdownHarnessOptions | undefined,
) {
  return {
    files: { [path]: fileSpec(options) },
    ...listedImages(options),
  };
}

function fileSpec(options: MarkdownHarnessOptions | undefined): FakeFileSpec {
  return {
    text: options?.text ?? "Hello\n",
    ...(options?.fileId === undefined ? {} : { fileId: options.fileId }),
    ...(options?.fileError === undefined ? {} : { error: options.fileError }),
  };
}

function listedImages(options: MarkdownHarnessOptions | undefined) {
  if (options?.images === undefined) {
    return {};
  }
  return { images: options.images };
}
