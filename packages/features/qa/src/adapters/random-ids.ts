import { randomUUID } from "node:crypto";

import type { QaIds } from "../application/ports/qa-ids.js";

export function createRandomQaIds(): QaIds {
  return {
    nextSessionId: () => randomUUID(),
    nextMessageId: () => randomUUID(),
    nextJobId: () => randomUUID(),
  };
}
