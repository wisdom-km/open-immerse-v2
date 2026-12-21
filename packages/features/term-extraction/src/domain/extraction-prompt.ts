import { TERM_PROMPT_VERSION } from "./versions.js";

export type ExtractionPrompt = Readonly<{
  system: string;
  user: string;
  version: string;
}>;

export type ExtractionPromptInput = Readonly<{
  page: number;
  text: string;
}>;

/** 提示词只发文字层文本。不包含 PDF 字节或路径。 */
export function buildExtractionPrompt(
  input: ExtractionPromptInput,
): ExtractionPrompt {
  return {
    version: TERM_PROMPT_VERSION,
    system:
      'Extract academic terms from the given page text. Reply with JSON only: {"terms":[{"surface":"...","variants":[],"translation":"...","keepOriginal":false,"blockId":"...","sourceBlockId":"...","definitionText":null,"domainId":null,"domainName":null}]}. Do not invent pages. Use only the supplied text.',
    user: `page: ${String(input.page)}\ntext:\n${input.text}`,
  };
}
