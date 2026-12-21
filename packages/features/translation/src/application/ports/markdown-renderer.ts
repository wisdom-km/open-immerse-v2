import type { MdContext, MdDocument } from "@oi/contracts";

/** 装配根注入 `markdown.renderMarkdown`；本切片不直接依赖 markdown 包。 */
export type MarkdownRenderer = {
  render(text: string, context: MdContext): MdDocument;
};
