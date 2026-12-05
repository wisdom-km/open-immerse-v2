import { expect, it, vi } from "vitest";

import {
  LOG_DISPLAY_NAME,
  createClearDebugLogs,
  createDiagnosticState,
  createRevealLogs,
  createSetDebugMode,
} from "../../src/index.js";

it("forwards deleteFiles and does not invent a deletion", () => {
  const apply = vi.fn();
  const setMode = createSetDebugMode({ apply });
  expect(setMode({ enabled: false, deleteFiles: true })).toEqual({
    ok: true,
    value: { debugEnabled: false },
  });
  expect(setMode({ enabled: false, deleteFiles: false })).toEqual({
    ok: true,
    value: { debugEnabled: false },
  });
  expect(setMode({ enabled: true })).toEqual({
    ok: true,
    value: { debugEnabled: true },
  });
  expect(apply.mock.calls).toEqual([
    [{ enabled: false, deleteFiles: true }],
    [{ enabled: false, deleteFiles: false }],
    [{ enabled: true }],
  ]);
  expect(setMode({ enabled: false }).ok).toBe(false);
  expect(apply).toHaveBeenCalledTimes(3);
});

it("clears only through the clear port", () => {
  const clear = vi.fn();
  expect(createClearDebugLogs({ clear })()).toEqual({
    ok: true,
    value: { cleared: true },
  });
  expect(clear).toHaveBeenCalledTimes(1);
});

it("returns a display name and no folder path", () => {
  const state = createDiagnosticState({
    enabled: () => true,
    platform: "darwin",
  })();
  expect(state).toEqual({
    debugEnabled: true,
    logName: LOG_DISPLAY_NAME,
    revealLabel: "在访达中显示",
  });
  expect(JSON.stringify(state)).not.toContain("/");
  const missing = createRevealLogs({ reveal: () => false })();
  expect(missing).toEqual({ ok: false, error: { code: "not_found" } });
  expect(JSON.stringify(missing)).not.toContain("Users");
});
