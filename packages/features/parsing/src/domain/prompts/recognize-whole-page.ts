export const WHOLE_PAGE_PROMPT_VERSION = "wp-1" as const;

export type WholePagePrompt = Readonly<{
  promptVersion: typeof WHOLE_PAGE_PROMPT_VERSION;
  system: string;
  user: string;
}>;

export function buildWholePagePrompt(page: number): WholePagePrompt {
  return {
    promptVersion: WHOLE_PAGE_PROMPT_VERSION,
    system: SYSTEM_PROMPT,
    user: userPrompt(page),
  };
}

const SYSTEM_PROMPT = [
  "You recognize one academic PDF page image.",
  "Return only JSON with this shape:",
  '{"page":<number>,"blocks":[{"kind":"paragraph|heading|formula_inline|formula_display|figure|table|caption|other","text":<string|null>,"latex":<string|null>,"bbox":{"x":<0-1>,"y":<0-1>,"width":<0-1>,"height":<0-1>}|null}]}',
  "Use reading order. Coordinates are normalized 0-1 with origin at the top-left.",
  "If a box is unknown, set bbox to null. Do not wrap the JSON in markdown.",
].join(" ");

function userPrompt(page: number): string {
  return `Recognize page ${String(page)}. Output JSON only.`;
}
