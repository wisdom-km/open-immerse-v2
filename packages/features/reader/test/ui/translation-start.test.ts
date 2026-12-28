import { expect, it } from "vitest";

import { startIfNeeded } from "../../src/ui/translation-start.js";
import type { TranslationPort } from "../../src/ui/translation-types.js";

it("does not clear a newer start lock when an older start returns", async () => {
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const startLock = { current: false };
  let live = true;
  const started = startIfNeeded(
    port(pending),
    "paper",
    startLock,
    { current: undefined },
    () => undefined,
    { current: undefined },
    () => live,
    () => Promise.resolve([]),
    { current: false },
  );
  expect(startLock.current).toBe(true);
  live = false;
  startLock.current = true;
  release?.();
  await started;
  expect(startLock.current).toBe(true);
});

function port(hold: Promise<void>): TranslationPort {
  return {
    getBlocks() {
      return Promise.resolve({ ok: true as const, blocks: [] });
    },
    async startDocument() {
      await hold;
      return { ok: true as const, jobId: "job-1" };
    },
    cancelDocument() {
      return Promise.resolve({ ok: true as const });
    },
    retranslateBlock() {
      return Promise.resolve({ ok: true as const });
    },
    onProgress() {
      return () => undefined;
    },
    onBlockChanged() {
      return () => undefined;
    },
  };
}
