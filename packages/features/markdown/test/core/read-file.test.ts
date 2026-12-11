import { expect, it } from "vitest";

import { createOpenFile, createReadFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("reads the opened file again and rejects an unknown id", async () => {
  const ctx = createMarkdownHarness({ text: "Hello\n" });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    return;
  }
  ctx.reader.setText(ctx.path, "Changed\n");
  const read = await createReadFile(ctx.deps)({
    source: { kind: "file", fileId: opened.value.source.fileId },
  });
  expect(read.ok).toBe(true);
  if (read.ok) {
    expect(read.value.doc.revision).not.toBe(opened.value.doc.revision);
    expect(read.value.truncated).toBe(false);
  }
  expect(ctx.reader.textReads()).toBe(2);
  const missing = await createReadFile(ctx.deps)({
    source: { kind: "file", fileId: "absent" },
  });
  expect(missing.ok).toBe(false);
  if (!missing.ok) {
    expect(missing.error.code).toBe("not_found");
  }
  const vault = await createReadFile(ctx.deps)({
    source: { kind: "vault", vaultId: "vault-1", fileId: "file-x" },
  });
  expect(vault.ok).toBe(false);
  if (!vault.ok) {
    expect(vault.error.code).toBe("not_found");
  }
  expect(absolutePathLeaks(read, ["/secret"])).toEqual([]);
});
