import { expect, it } from "vitest";

import {
  markdownOpenErrorCopy,
  type MarkdownOpenErrorCode,
} from "../../src/ui/markdown-open-error-copy.js";

const CASES: readonly {
  readonly code: MarkdownOpenErrorCode;
  readonly text: string;
}[] = [
  {
    code: "not_found",
    text: "找不到这个文件，可能已被移动或删除",
  },
  {
    code: "permission_denied",
    text: "没有权限读取这个文件",
  },
  {
    code: "decode_failed",
    text: "无法按 UTF-8 读取这个文件",
  },
  {
    code: "too_large",
    text: "文件超过大小上限，无法打开",
  },
];

it("maps each open failure code to the locked sentence", () => {
  for (const item of CASES) {
    expect(markdownOpenErrorCopy(item.code)).toBe(item.text);
  }
});

it("keeps the four sentences distinct without punctuation, paths, or digits", () => {
  const sentences = CASES.map((item) => markdownOpenErrorCopy(item.code));
  expect(new Set(sentences).size).toBe(4);
  for (const sentence of sentences) {
    expect(sentence.endsWith("。")).toBe(false);
    expect(sentence.endsWith(".")).toBe(false);
    expect(sentence.includes("/")).toBe(false);
    expect(sentence.includes("\\")).toBe(false);
    expect(sentence.replaceAll("UTF-8", "").match(/\d/)).toBeNull();
  }
});
