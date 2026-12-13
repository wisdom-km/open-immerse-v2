import type { Clock } from "@oi/kernel";

import type { Delay, DelayHandle } from "../application/ports/delay.js";

type Scheduled = {
  readonly ms: number;
  readonly run: () => void | Promise<void>;
  cancelled: boolean;
};

export function createFakeDelay(): Delay & {
  readonly delays: () => readonly number[];
  readonly fire: () => Promise<void>;
} {
  const queue: Scheduled[] = [];
  const history: number[] = [];
  return {
    after(ms, run) {
      history.push(ms);
      return enqueue(queue, ms, run);
    },
    delays: () => history,
    async fire() {
      await fireNext(queue);
    },
  };
}

export function createManualClock(start = 0): Clock & {
  readonly set: (ms: number) => void;
} {
  const state = { now: start };
  return {
    nowMs: () => state.now,
    set(ms: number) {
      state.now = ms;
    },
  };
}

function enqueue(
  queue: Scheduled[],
  ms: number,
  run: () => void | Promise<void>,
): DelayHandle {
  const item: Scheduled = { ms, run, cancelled: false };
  queue.push(item);
  return {
    cancel() {
      item.cancelled = true;
    },
  };
}

async function fireNext(queue: Scheduled[]): Promise<void> {
  while (queue.length > 0) {
    const item = queue.shift();
    if (item !== undefined && !item.cancelled) {
      await item.run();
      return;
    }
  }
}
