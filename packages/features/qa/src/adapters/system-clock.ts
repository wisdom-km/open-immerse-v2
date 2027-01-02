import type { QaClock } from "../application/ports/qa-clock.js";

export function createSystemQaClock(): QaClock {
  return {
    nowIso() {
      return new Date().toISOString();
    },
  };
}
