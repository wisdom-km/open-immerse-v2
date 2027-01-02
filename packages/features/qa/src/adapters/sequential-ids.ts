import type { QaIds } from "../application/ports/qa-ids.js";

export function createSequentialQaIds(prefix = "qa"): QaIds {
  const state = { n: 0 };
  const next = (kind: string): string => {
    state.n += 1;
    return `${prefix}-${kind}-${String(state.n)}`;
  };
  return {
    nextSessionId: () => next("session"),
    nextMessageId: () => next("message"),
    nextJobId: () => next("job"),
  };
}
