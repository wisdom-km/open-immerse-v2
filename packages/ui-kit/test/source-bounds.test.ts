import { expect, it } from "vitest";

declare global {
  interface ImportMeta {
    glob: (
      pattern: string,
      options: { query: string; import: "default"; eager: true },
    ) => Record<string, string>;
  }
}

const sources = import.meta.glob("../src/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
});

const banned = [
  "dangerouslySetInnerHTML",
  "file://",
  "markdown-it",
  "micromark",
  "mdast",
  "writeFile",
  "window.open",
];

it("draws nodes without a parser, HTML injection, or file URLs", () => {
  const entries = Object.entries(sources);
  expect(entries.length).toBeGreaterThan(0);
  for (const [name, source] of entries) {
    if (typeof source !== "string") {
      throw new Error(name);
    }
    for (const word of banned) {
      expect(source.includes(word), `${name} ${word}`).toBe(false);
    }
    const importsKatex = source.includes('from "katex"');
    expect(importsKatex, name).toBe(name.endsWith("math.tsx"));
  }
  const math = sources["../src/markdown/math.tsx"];
  if (typeof math !== "string") {
    throw new Error("math source");
  }
  expect(math.includes("KATEX_SAFE_OPTIONS")).toBe(true);
  expect(math.includes("katex.render")).toBe(true);
  expect(math.includes("throwOnError")).toBe(false);
});
