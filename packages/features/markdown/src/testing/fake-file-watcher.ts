import type { WatchNotice } from "../domain/watch-debounce.js";
import type { FileWatcher } from "../application/ports/file-watcher.js";

export function createFakeFileWatcher(): FileWatcher & {
  readonly watching: (fileId: string) => boolean;
  readonly emit: (fileId: string, event: WatchNotice) => void;
} {
  const listeners = new Map<string, (event: WatchNotice) => void>();
  return {
    watch(fileId, onEvent) {
      listeners.set(fileId, onEvent);
    },
    unwatch(fileId) {
      listeners.delete(fileId);
    },
    watching(fileId) {
      return listeners.has(fileId);
    },
    emit(fileId, event) {
      listeners.get(fileId)?.(event);
    },
  };
}
