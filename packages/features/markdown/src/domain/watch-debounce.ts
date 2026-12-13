export type WatchChange = "modified" | "deleted" | "renamed";

export type WatchNotice = {
  readonly change: WatchChange;
  readonly revision?: string;
};

export type PendingWatch = {
  readonly notice: WatchNotice;
  readonly atMs: number;
};

export function holdWatch(notice: WatchNotice, nowMs: number): PendingWatch {
  return { notice, atMs: nowMs };
}

export function waitMs(debounceMs: number): number {
  return nonNegative(debounceMs);
}

export function dueNotice(
  pending: PendingWatch | null,
  nowMs: number,
  debounceMs: number,
): WatchNotice | null {
  if (pending === null) {
    return null;
  }
  if (nowMs - pending.atMs < nonNegative(debounceMs)) {
    return null;
  }
  return pending.notice;
}

export function remainingMs(
  pending: PendingWatch,
  nowMs: number,
  debounceMs: number,
): number {
  const wait = nonNegative(debounceMs) - (nowMs - pending.atMs);
  if (wait > 0) {
    return wait;
  }
  return 0;
}

/**
 * 只有 modified 且 revision 变了才重载。revision 缺省时要读一次再比较。
 * deleted / renamed 不是重载。
 */
export function reloadNeeded(
  currentRevision: string,
  notice: WatchNotice,
): boolean {
  if (notice.change !== "modified") {
    return false;
  }
  if (notice.revision === undefined) {
    return true;
  }
  return notice.revision !== currentRevision;
}

function nonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}
