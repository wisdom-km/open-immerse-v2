export function isAbortError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const name = "name" in error ? error.name : "";
  return name === "AbortError" || name === "TimeoutError";
}

export function combineSignals(
  timeoutMs: number,
  signal: AbortSignal | undefined,
): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (signal === undefined) {
    return timeout;
  }
  return AbortSignal.any([timeout, signal]);
}
