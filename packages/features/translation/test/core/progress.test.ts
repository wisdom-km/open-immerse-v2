import { expect, it } from "vitest";

import {
  aggregateBlockProgress,
  aggregatePageProgress,
  countFinishedBlocks,
} from "../../src/index.js";

const documentId = "ab".repeat(32);

it("reports recognize progress in pages", () => {
  expect(aggregatePageProgress("job-1", documentId, 1, 4)).toEqual({
    jobId: "job-1",
    documentId,
    step: "recognize",
    done: 1,
    total: 4,
    unit: "pages",
  });
});

it("reports translate progress in blocks", () => {
  expect(aggregateBlockProgress("job-1", documentId, 2, 8)).toEqual({
    jobId: "job-1",
    documentId,
    step: "translate",
    done: 2,
    total: 8,
    unit: "blocks",
  });
});

it("clamps done so it never exceeds total", () => {
  expect(aggregateBlockProgress("job-1", documentId, 9, 8).done).toBe(8);
  expect(aggregatePageProgress("job-1", documentId, -1, 3).done).toBe(0);
});

it("counts success and failed blocks as finished", () => {
  expect(
    countFinishedBlocks(["success", "failed", "pending", "retranslating"]),
  ).toEqual({ done: 2, total: 4 });
});
