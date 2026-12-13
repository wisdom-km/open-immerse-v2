import { expect, it } from "vitest";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

const BANNED = ["/secret"];

it("returns not_found when the reader cannot see the file", async () => {
  await expectCode("not_found");
});

it("returns permission_denied when the reader is refused", async () => {
  await expectCode("permission_denied");
});

it("returns decode_failed when the bytes are not UTF-8", async () => {
  await expectCode("decode_failed");
});

it("returns cancelled when the dialog is dismissed", async () => {
  const ctx = createMarkdownHarness();
  const deps = {
    ...ctx.deps,
    picker: {
      pick() {
        return Promise.resolve({ kind: "cancelled" as const });
      },
    },
  };
  const result = await createOpenFile(deps)({ kind: "dialog" });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("cancelled");
  }
  expect(ctx.reader.textReads()).toBe(0);
  expect(absolutePathLeaks(result, BANNED)).toEqual([]);
});

it("returns cancelled when the read signal is already aborted", async () => {
  const ctx = createMarkdownHarness({ signal: { aborted: true } });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("cancelled");
  }
  expect(ctx.reader.textReads()).toBe(0);
});

it("replaces a path-shaped file id before the seam returns it", async () => {
  const ctx = createMarkdownHarness({ fileId: "/secret/root/note.md" });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.source.fileId.startsWith("/")).toBe(false);
  expect(result.value.doc.fileId).toBe(result.value.source.fileId);
  expect(absolutePathLeaks(result, BANNED)).toEqual([]);
});

it("returns not_found when the recent id is unknown", async () => {
  const ctx = createMarkdownHarness();
  const result = await createOpenFile(ctx.deps)({
    kind: "recent",
    recentId: "missing",
  });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("not_found");
  }
  expect(ctx.reader.textReads()).toBe(0);
});

async function expectCode(
  code: "not_found" | "permission_denied" | "decode_failed",
): Promise<void> {
  const ctx = createMarkdownHarness({ fileError: code });
  const result = await createOpenFile(ctx.deps)({
    kind: "dropped",
    path: ctx.path,
  });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe(code);
  }
  expect(ctx.recent.list()).toEqual([]);
  expect(absolutePathLeaks(result, BANNED)).toEqual([]);
}
