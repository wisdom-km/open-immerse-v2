import type { MdContext, MdDocument } from "@oi/contracts";

export type MarkdownRenderer = {
  render(text: string, context: MdContext): MdDocument;
};
