import type { RunningAsk } from "./run-ask.js";

export type QaRuntime = {
  running: Map<string, RunningAsk>;
};

export function createQaRuntime(): QaRuntime {
  return { running: new Map() };
}
