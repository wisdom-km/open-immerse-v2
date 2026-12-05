export type ClearDebugLogs = () => {
  readonly ok: true;
  readonly value: { readonly cleared: true };
};

export function createClearDebugLogs(deps: {
  readonly clear: () => void;
}): ClearDebugLogs {
  return () => {
    deps.clear();
    return { ok: true, value: { cleared: true } };
  };
}
