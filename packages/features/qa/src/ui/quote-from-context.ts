import type { ContentAnchor, QaAskRequest } from "@oi/contracts";

/** 桌面「问 AI」把选区写入 `context.text`；契约里没有单独的 selectedText 字段。 */
export function selectedQuoteText(
  context: QaAskRequest["context"],
): string | undefined {
  const exact = context.text.trim();
  return exact.length === 0 ? undefined : exact;
}

/**
 * 把当前选区收成 `qa.ask` 的 `quote`。
 * 页码与采用版本桌面未传入，按笔记选区同一套缺省：page 1、revision `text-layer`。
 */
export function quoteFromContext(
  documentId: string,
  context: QaAskRequest["context"],
): ContentAnchor | undefined {
  const exact = selectedQuoteText(context);
  if (exact === undefined) {
    return undefined;
  }
  return {
    documentId: documentId as ContentAnchor["documentId"],
    revisionId: "text-layer" as ContentAnchor["revisionId"],
    page: 1,
    blockId: null,
    quote: { exact },
    bbox: null,
    sourceTextHash: null,
  };
}
