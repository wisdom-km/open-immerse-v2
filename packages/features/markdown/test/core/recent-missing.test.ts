import { expect, it } from "vitest";

import { createListRecent, createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("marks a recent item missing only when the file is absent", async () => {
  const ctx = createMarkdownHarness();
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  const found = createListRecent(ctx.deps.recent)();
  expect(found.ok).toBe(true);
  if (!found.ok) {
    return;
  }
  expect(found.value[0]?.missing).toBe(false);

  ctx.recent.setPresence("recent-1", "unreadable");
  const blocked = createListRecent(ctx.deps.recent)();
  expect(blocked.ok && blocked.value[0]?.missing).toBe(false);

  ctx.recent.setPresence("recent-1", "absent");
  const missing = createListRecent(ctx.deps.recent)();
  expect(missing.ok && missing.value[0]?.missing).toBe(true);
  expect(Object.keys(missing.ok ? (missing.value[0] ?? {}) : {})).toEqual([
    "recentId",
    "fileName",
    "folderName",
    "missing",
  ]);
  expect(absolutePathLeaks(missing, ["/secret"])).toEqual([]);
});
