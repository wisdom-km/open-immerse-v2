import { expect, it } from "vitest";

import { projectBlockView, shouldRenderShownMarkdown } from "../../src/pure.js";

it("returns current when the latest version succeeded", () => {
  const versions = [version(1, "success", "d1", "你好。")];
  expect(projectBlockView(versions, "d1")).toEqual({
    display: "current",
    shown: versions[0],
    latest: versions[0],
    digestMismatch: false,
  });
});

it("keeps the previous success when retranslation failed", () => {
  const first = version(1, "success", "d1", "旧译文。");
  const failed = version(2, "failed", "d1", null);
  const projected = projectBlockView([first, failed], "d1");
  expect(projected?.display).toBe("previous_with_failure");
  expect(projected?.shown).toEqual(first);
  expect(projected?.latest).toEqual(failed);
  expect(shouldRenderShownMarkdown("previous_with_failure", first)).toBe(true);
});

it("returns pending when formulaDigest does not match the current digest", () => {
  const stored = version(1, "success", "old", "旧正文。");
  expect(projectBlockView([stored], "new")).toEqual({
    display: "pending",
    shown: null,
    latest: stored,
    digestMismatch: true,
  });
});

it("returns pending when the first version is still retranslating", () => {
  const pending = version(1, "retranslating", "d1", null);
  expect(projectBlockView([pending], "d1")?.display).toBe("pending");
});

it("returns never_succeeded when every version failed", () => {
  const failed = version(1, "failed", "d1", null);
  expect(projectBlockView([failed], "d1")?.display).toBe("never_succeeded");
});

function version(
  versionNumber: number,
  status: "success" | "failed" | "retranslating",
  formulaDigest: string,
  markdown: string | null,
) {
  return { version: versionNumber, status, formulaDigest, markdown };
}
