import type { PageFactsStore, PageWorkFacts } from "./ingest-local-types.js";

export const noopStartResult = {
  ok: true as const,
  value: { jobId: "noop", reusedBlocks: 0, queuedBlocks: 0 },
};

export function recordedPageCountOf(
  documentId: string,
  recorded: ((documentId: string) => number | undefined) | undefined,
  remembered: ReadonlyMap<string, number>,
  inputPageCount: number | undefined,
): number | undefined {
  const persisted = recorded?.(documentId);
  if (isKnownPageCount(persisted)) {
    return persisted;
  }
  const held = remembered.get(documentId);
  if (isKnownPageCount(held)) {
    return held;
  }
  return isKnownPageCount(inputPageCount) ? inputPageCount : undefined;
}

export function documentTranslationSettled(
  facts: PageFactsStore,
  documentId: string,
  pageCount: number,
): boolean {
  if (!isKnownPageCount(pageCount)) {
    return false;
  }
  for (let page = 1; page <= pageCount; page += 1) {
    const stored = facts.read(documentId, page);
    if (!stored.ok || !pageSettled(stored.value)) {
      return false;
    }
  }
  return true;
}

function pageSettled(page: PageWorkFacts): boolean {
  if (page.adopted && page.translationComplete) {
    return true;
  }
  if (page.recognitionFailed && !page.recognitionRetryable && !page.adopted) {
    return true;
  }
  return page.translationFailed && !page.translationRetryable && page.adopted;
}

function isKnownPageCount(pageCount: number | undefined): pageCount is number {
  return (
    typeof pageCount === "number" &&
    Number.isInteger(pageCount) &&
    pageCount >= 1
  );
}
