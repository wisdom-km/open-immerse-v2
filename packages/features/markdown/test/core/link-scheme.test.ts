import { expect, it } from "vitest";

import type { ResolvedLink } from "@oi/contracts";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

const BANNED = ["/etc", "passwd", "Outside", "C:", "file:", "/secret"];

const SOURCE = [
  "# Title",
  "",
  "[web](https://example.com/a)",
  "[secure](http://example.com/b)",
  "[mail](mailto:a@example.com)",
  "[caps](MAILTO:a@example.com)",
  "[rel](./note.md)",
  "[hash](#标题)",
  "[ftp](ftp://example.com/x)",
  "[script](javascript:void)",
  "[abs](/etc/passwd)",
  "[disk](file:///etc/passwd)",
  "[win](C:/Outside/note.md)",
  "",
  "见 [[目标]] 与 [[/etc/passwd|别名]]",
  "",
  "> [quoted](./inside.md)",
  "",
  "- [item](https://example.com/item)",
  "",
].join("\n");

it("classifies link schemes and blanks absolute raw values", async () => {
  const opened = await openSource(SOURCE);
  expect(opened.links).toEqual(expectedLinks());
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

it("leaves image nodes and code-block destinations out of links", async () => {
  const image = await openSource("![图](pic.png)\n");
  expect(image.links).toEqual([]);
  expect(image.images).toHaveLength(1);
  expect(image.images[0]?.assetId).toBeNull();

  const fenced = await openSource(
    "```\n[no](https://example.com/hidden)\n```\n\n[yes](https://example.com/shown)\n",
  );
  expect(fenced.links).toEqual([external("https://example.com/shown")]);
  const wrapped = await openSource(
    "*见 [web](https://example.com/em)* **粗** ~~删~~\n",
  );
  expect(wrapped.links).toEqual([external("https://example.com/em")]);
  expect(absolutePathLeaks(fenced, BANNED)).toEqual([]);
});

function external(url: string): ResolvedLink {
  return { kind: "external", url, raw: url };
}

function inactive(
  reason: "relative" | "wikilink" | "unsupported_scheme" | "anchor",
  raw: string,
): ResolvedLink {
  return { kind: "inactive", reason, raw };
}

function expectedLinks(): ResolvedLink[] {
  return [
    external("https://example.com/a"),
    external("http://example.com/b"),
    external("mailto:a@example.com"),
    external("MAILTO:a@example.com"),
    inactive("relative", "./note.md"),
    inactive("anchor", "#标题"),
    inactive("unsupported_scheme", "ftp://example.com/x"),
    inactive("unsupported_scheme", "javascript:void"),
    inactive("relative", ""),
    inactive("unsupported_scheme", ""),
    inactive("relative", ""),
    inactive("wikilink", "目标"),
    inactive("wikilink", ""),
    inactive("relative", "./inside.md"),
    external("https://example.com/item"),
  ];
}

async function openSource(text: string) {
  const ctx = createMarkdownHarness({ text });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}
