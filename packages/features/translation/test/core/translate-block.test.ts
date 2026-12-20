import { expect, it } from "vitest";

import { PROMPT_VERSION, buildTranslatePrompt } from "../../src/index.js";

const base = {
  placeholderText: "The loss ⟦f1⟧ decreases.",
  blockKind: "paragraph" as const,
  targetLang: "zh-CN",
  glossaryHits: [],
  contextBefore: "",
  contextAfter: "",
};

it("builds a prompt that keeps placeholders and asks for clean Markdown", () => {
  const prompt = buildTranslatePrompt(base);
  expect(prompt.promptVersion).toBe(PROMPT_VERSION);
  expect(prompt.system).toContain("zh-CN");
  expect(prompt.system).toContain("⟦f1⟧");
  expect(prompt.system).toContain("clean Markdown");
  expect(prompt.user).toContain("The loss ⟦f1⟧ decreases.");
  expect(prompt.user).not.toContain("Glossary");
});

it("omits the glossary section when no terms hit", () => {
  const empty = buildTranslatePrompt(base);
  const again = buildTranslatePrompt({ ...base, glossaryHits: [] });
  expect(empty.user).toBe(again.user);
  expect(empty.user.includes("Glossary")).toBe(false);
});

it("includes only the hits passed in and uses the custom target language", () => {
  const prompt = buildTranslatePrompt({
    ...base,
    targetLang: "zh-TW",
    glossaryHits: [{ source: "loss", target: "損失" }],
  });
  expect(prompt.system).toContain("zh-TW");
  expect(prompt.user).toContain("loss → 損失");
});

it("adds surrounding context without treating it as the source block", () => {
  const prompt = buildTranslatePrompt({
    ...base,
    contextBefore: "Previous sentence.",
    contextAfter: "Next sentence.",
  });
  expect(prompt.user).toContain("Previous sentence.");
  expect(prompt.user).toContain("Next sentence.");
  expect(prompt.user).toContain("Do not translate it into the answer.");
  expect(prompt.user).toContain("Source block:\nThe loss ⟦f1⟧ decreases.");
});

it("returns the same prompt when the same input is built twice", () => {
  expect(buildTranslatePrompt(base)).toEqual(buildTranslatePrompt(base));
});
