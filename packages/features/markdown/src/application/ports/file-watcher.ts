import type { WatchNotice } from "../../domain/watch-debounce.js";

export type FileWatcher = {
  watch(fileId: string, onEvent: (event: WatchNotice) => void): void;
  unwatch(fileId: string): void;
};
