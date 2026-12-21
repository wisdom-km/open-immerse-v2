import { expect, it } from "vitest";

import { createDocumentPipelineLock } from "../src/main/document-pipeline-lock.js";

it("holds one pipeline per document and releases it by job id", () => {
  const lock = createDocumentPipelineLock();
  const first = {
    jobId: "job-1",
    abort: new AbortController(),
    kind: "pipeline" as const,
  };
  const second = {
    jobId: "job-2",
    abort: new AbortController(),
    kind: "pipeline" as const,
  };
  expect(lock.tryBegin("doc-a", first)).toBe(true);
  expect(lock.tryBegin("doc-a", second)).toBe(false);
  expect(lock.current("doc-a")?.jobId).toBe("job-1");
  expect(lock.tryBegin("doc-b", second)).toBe(true);
  lock.end("doc-a", "job-other");
  expect(lock.current("doc-a")?.jobId).toBe("job-1");
  lock.end("doc-a", "job-1");
  expect(lock.current("doc-a")).toBeUndefined();
  expect(lock.current("doc-b")?.jobId).toBe("job-2");
});

it("cancels the held pipeline for a job id", () => {
  const lock = createDocumentPipelineLock();
  const abort = new AbortController();
  expect(
    lock.tryBegin("doc-a", { jobId: "job-1", abort, kind: "pipeline" }),
  ).toBe(true);
  expect(lock.cancel("missing")).toBe(false);
  expect(lock.cancel("job-1")).toBe(true);
  expect(abort.signal.aborted).toBe(true);
  expect(lock.documentFor("job-1")).toBe("doc-a");
});

it("does not cancel a retranslate hold", () => {
  const lock = createDocumentPipelineLock();
  const abort = new AbortController();
  expect(
    lock.tryBegin("doc-a", {
      jobId: "retranslate-1",
      abort,
      kind: "retranslate",
    }),
  ).toBe(true);
  expect(lock.cancel("retranslate-1")).toBe(false);
  expect(abort.signal.aborted).toBe(false);
  expect(lock.current("doc-a")?.jobId).toBe("retranslate-1");
});

it("resolves waiters when the held lock is released", async () => {
  const lock = createDocumentPipelineLock();
  expect(
    lock.tryBegin("doc-a", {
      jobId: "retranslate-1",
      abort: new AbortController(),
      kind: "retranslate",
    }),
  ).toBe(true);
  let released = false;
  const waiting = lock.waitForRelease("doc-a").then(() => {
    released = true;
  });
  expect(released).toBe(false);
  lock.end("doc-a", "retranslate-1");
  await waiting;
  expect(released).toBe(true);
  await lock.waitForRelease("doc-a");
});
