import type { GlossaryEntry } from "../glossary.js";
import type { TranslationBlockKind } from "../cache-key.js";
import { PROMPT_VERSION } from "../versions.js";

export type TranslatePromptInput = Readonly<{
  placeholderText: string;
  blockKind: TranslationBlockKind;
  targetLang: string;
  glossaryHits: readonly GlossaryEntry[];
  contextBefore: string;
  contextAfter: string;
}>;

export type TranslatePrompt = Readonly<{
  promptVersion: typeof PROMPT_VERSION;
  system: string;
  user: string;
}>;

function glossarySection(hits: readonly GlossaryEntry[]): string {
  if (hits.length === 0) {
    return "";
  }
  const lines = hits.map((entry) => {
    const note =
      entry.note === undefined || entry.note === "" ? "" : ` (${entry.note})`;
    return `- ${entry.source} → ${entry.target}${note}`;
  });
  return `Glossary (use these translations when the source term appears):\n${lines.join("\n")}\n\n`;
}

function contextSection(before: string, after: string): string {
  if (before === "" && after === "") {
    return "";
  }
  const parts: string[] = [
    "Surrounding context is for disambiguation only. Do not translate it into the answer.",
  ];
  if (before !== "") {
    parts.push(`Previous block:\n${before}`);
  }
  if (after !== "") {
    parts.push(`Next block:\n${after}`);
  }
  return `${parts.join("\n\n")}\n\n`;
}

function systemPrompt(
  targetLang: string,
  blockKind: TranslationBlockKind,
): string {
  return [
    `Translate the academic source block into ${targetLang}.`,
    `The block kind is ${blockKind}. Return only the translated block as clean Markdown.`,
    "Keep formula placeholders such as ⟦f1⟧ unchanged, in the same count and order.",
    "Keep code, identifiers, citation keys, and proper nouns that should remain in the source language.",
    "Keep paragraph structure. Do not add heading, list, or quotation markers.",
    "Do not wrap the answer in fences, labels, or commentary.",
  ].join("\n");
}

/** 提示词正文只在本文件。空术语表时不出现术语段落。 */
export function buildTranslatePrompt(
  input: TranslatePromptInput,
): TranslatePrompt {
  const user = [
    glossarySection(input.glossaryHits),
    contextSection(input.contextBefore, input.contextAfter),
    `Source block:\n${input.placeholderText}`,
  ].join("");
  return {
    promptVersion: PROMPT_VERSION,
    system: systemPrompt(input.targetLang, input.blockKind),
    user,
  };
}
