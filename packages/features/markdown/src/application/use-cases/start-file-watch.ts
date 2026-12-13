import type { MdFileEvent, MdFileEventChange } from "@oi/contracts";
import type { Clock } from "@oi/kernel";

import {
  dueNotice,
  holdWatch,
  reloadNeeded,
  remainingMs,
  waitMs,
  type PendingWatch,
  type WatchNotice,
} from "../../domain/watch-debounce.js";
import type { Delay } from "../ports/delay.js";
import type { FileWatcher } from "../ports/file-watcher.js";

export type FileWatchInput = {
  readonly fileId: string;
  readonly watcher: FileWatcher;
  readonly delay: Delay;
  readonly clock: Clock;
  readonly debounceMs: number;
  readonly currentRevision: () => string;
  readonly reload: () => Promise<string | null>;
  readonly publish: (event: MdFileEvent) => void;
};

export function startFileWatch(input: FileWatchInput): () => void {
  const state: {
    pending: PendingWatch | null;
    timer: { cancel(): void } | null;
    stopped: boolean;
  } = {
    pending: null,
    timer: null,
    stopped: false,
  };
  input.watcher.watch(input.fileId, (notice) => {
    schedule(input, state, notice);
  });
  return () => {
    state.stopped = true;
    state.timer?.cancel();
    state.timer = null;
    input.watcher.unwatch(input.fileId);
  };
}

type WatchState = {
  pending: PendingWatch | null;
  timer: { cancel(): void } | null;
  stopped: boolean;
};

function schedule(
  input: FileWatchInput,
  state: WatchState,
  notice: WatchNotice,
): void {
  if (state.stopped) {
    return;
  }
  state.pending = holdWatch(notice, input.clock.nowMs());
  state.timer?.cancel();
  state.timer = input.delay.after(waitMs(input.debounceMs), () =>
    flush(input, state),
  );
}

async function flush(input: FileWatchInput, state: WatchState): Promise<void> {
  state.timer = null;
  if (state.stopped || state.pending === null) {
    return;
  }
  const notice = dueNotice(
    state.pending,
    input.clock.nowMs(),
    input.debounceMs,
  );
  if (notice === null) {
    const wait = remainingMs(
      state.pending,
      input.clock.nowMs(),
      input.debounceMs,
    );
    state.timer = input.delay.after(wait, () => flush(input, state));
    return;
  }
  state.pending = null;
  await deliver(input, state, notice);
}

async function deliver(
  input: FileWatchInput,
  state: WatchState,
  notice: WatchNotice,
): Promise<void> {
  if (notice.change !== "modified") {
    publish(input, notice.change, null);
    return;
  }
  if (!reloadNeeded(input.currentRevision(), notice)) {
    return;
  }
  const revision = await input.reload();
  if (state.stopped || revision === null) {
    return;
  }
  publish(input, "modified", revision);
}

function publish(
  input: FileWatchInput,
  change: MdFileEventChange,
  revision: string | null,
): void {
  if (revision === null) {
    input.publish({ fileId: input.fileId, change });
    return;
  }
  input.publish({ fileId: input.fileId, change, revision });
}
