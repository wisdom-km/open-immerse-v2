import { expect, it } from "vitest";

import { createDocumentPipelineLock } from "../src/main/document-pipeline-lock.js";

it("holds one pipeline per document and releases it by job id", () => {
  const lock = createDocumentPipelineLock();
  const first = { jobId: "job-1", abort: new AbortController() };
  const second = { jobId: "job-2", abort: new AbortController() };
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
  expect(lock.tryBegin("doc-a", { jobId: "job-1", abort })).toBe(true);
  expect(lock.cancel("missing")).toBe(false);
  expect(lock.cancel("job-1")).toBe(true);
  expect(abort.signal.aborted).toBe(true);
  expect(lock.documentFor("job-1")).toBe("doc-a");
});
