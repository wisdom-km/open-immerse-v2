import { expect, it } from "vitest";

import { createListRecent, createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("lists the file name and folder name without an absolute path", async () => {
  const ctx = createMarkdownHarness({ path: "/secret/root/note.md" });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  const listed = createListRecent(ctx.deps.recent)();
  expect(listed).toEqual({
    ok: true,
    value: [
      {
        recentId: "recent-1",
        fileName: "note.md",
        folderName: "root",
        missing: false,
      },
    ],
  });
  expect(absolutePathLeaks(listed, ["/secret"])).toEqual([]);
  expect(Object.keys(listed.ok ? (listed.value[0] ?? {}) : {})).toEqual([
    "recentId",
    "fileName",
    "folderName",
    "missing",
  ]);
});
