// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";

import { desktopReaderClient } from "../src/renderer/reader-client.js";

afterEach(() => {
  delete (window as unknown as { oi?: unknown }).oi;
});

it("unwraps translation command results from window.oi", async () => {
  const host = window as unknown as { oi?: unknown };
  host.oi = {
    ingest: {},
    library: {},
    translation: {
      getBlocks: () =>
        Promise.resolve({ ok: true as const, value: [{ display: "pending" }] }),
      startDocument: () =>
        Promise.resolve({ ok: true as const, value: { jobId: "job-9" } }),
      cancelDocument: () =>
        Promise.resolve({ ok: false as const, error: { code: "not_found" } }),
      retranslateBlock: () =>
        Promise.resolve({
          ok: false as const,
          error: { code: "budget_exhausted" },
        }),
      onProgress: () => () => undefined,
      onBlockChanged: () => () => undefined,
    },
  };
  const port = desktopReaderClient().translation;
  expect(port).toBeDefined();
  if (port === undefined) {
    return;
  }
  expect(await port.getBlocks({ documentId: "paper" })).toEqual({
    ok: true,
    blocks: [{ display: "pending" }],
  });
  expect(await port.startDocument({ documentId: "paper" })).toEqual({
    ok: true,
    jobId: "job-9",
  });
  expect(await port.cancelDocument({ jobId: "job-9" })).toEqual({
    ok: false,
    code: "not_found",
  });
  expect(
    await port.retranslateBlock({ documentId: "paper", sourceBlockId: "b1" }),
  ).toEqual({ ok: false, code: "budget_exhausted" });
});
