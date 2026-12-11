import type { PathPick, PathPicker } from "../application/ports/path-picker.js";
import type { MdReadSignal } from "../application/ports/md-read-signal.js";

export function createFakePathPicker(
  next: PathPick,
): PathPicker & { readonly picks: () => number } {
  const counts = { picks: 0 };
  return {
    picks: () => counts.picks,
    pick(signal: MdReadSignal) {
      return Promise.resolve(picked(signal, counts, next));
    },
  };
}

function picked(
  signal: MdReadSignal,
  counts: { picks: number },
  next: PathPick,
): PathPick {
  if (signal.aborted || next.kind === "cancelled") {
    return { kind: "cancelled" };
  }
  counts.picks += 1;
  return { kind: "chosen", filePath: next.filePath };
}
