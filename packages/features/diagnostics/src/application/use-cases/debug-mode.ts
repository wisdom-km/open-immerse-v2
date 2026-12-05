import type { DebugModeChange, Result } from "@oi/kernel";

export type DebugModeFailure = { readonly code: "invalid_payload" };

export type SetDebugMode = (
  input: unknown,
) => Result<{ readonly debugEnabled: boolean }, DebugModeFailure>;

export function createSetDebugMode(deps: {
  readonly apply: (change: DebugModeChange) => void;
}): SetDebugMode {
  return (input) => applyChange(deps.apply, input);
}

function applyChange(
  apply: (change: DebugModeChange) => void,
  input: unknown,
): Result<{ readonly debugEnabled: boolean }, DebugModeFailure> {
  const change = readDebugChange(input);
  if (change === undefined) {
    return { ok: false, error: { code: "invalid_payload" } };
  }
  apply(change);
  return { ok: true, value: { debugEnabled: change.enabled } };
}

export function readDebugChange(value: unknown): DebugModeChange | undefined {
  const record = asRecord(value);
  if (record === undefined) {
    return undefined;
  }
  if (isEnable(record)) {
    return { enabled: true };
  }
  if (isDisable(record)) {
    return { enabled: false, deleteFiles: record.deleteFiles };
  }
  return undefined;
}

function isEnable(record: Record<string, unknown>): boolean {
  return record.enabled === true && Object.keys(record).length === 1;
}

function isDisable(
  record: Record<string, unknown>,
): record is { enabled: false; deleteFiles: boolean } {
  return (
    record.enabled === false &&
    typeof record.deleteFiles === "boolean" &&
    Object.keys(record).length === 2
  );
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}
