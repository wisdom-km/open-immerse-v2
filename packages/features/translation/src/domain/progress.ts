export type TranslationProgressStep = "recognize" | "translate";
export type TranslationProgressUnit = "pages" | "blocks";

export type TranslationProgress = Readonly<{
  jobId: string;
  documentId: string;
  step: TranslationProgressStep;
  done: number;
  total: number;
  unit: TranslationProgressUnit;
}>;

export type ProgressCount = Readonly<{
  done: number;
  total: number;
}>;

function clampCount(done: number, total: number): ProgressCount {
  const safeTotal = total < 0 ? 0 : Math.floor(total);
  const safeDone = done < 0 ? 0 : Math.floor(done);
  return {
    done: safeDone > safeTotal ? safeTotal : safeDone,
    total: safeTotal,
  };
}

function payload(
  jobId: string,
  documentId: string,
  step: TranslationProgressStep,
  unit: TranslationProgressUnit,
  count: ProgressCount,
): TranslationProgress {
  return {
    jobId,
    documentId,
    step,
    done: count.done,
    total: count.total,
    unit,
  };
}

/** 识别步骤按页汇总，形状与 translation.onProgress 一致。 */
export function aggregatePageProgress(
  jobId: string,
  documentId: string,
  donePages: number,
  totalPages: number,
): TranslationProgress {
  return payload(
    jobId,
    documentId,
    "recognize",
    "pages",
    clampCount(donePages, totalPages),
  );
}

/** 翻译步骤按块汇总，形状与 translation.onProgress 一致。 */
export function aggregateBlockProgress(
  jobId: string,
  documentId: string,
  doneBlocks: number,
  totalBlocks: number,
): TranslationProgress {
  return payload(
    jobId,
    documentId,
    "translate",
    "blocks",
    clampCount(doneBlocks, totalBlocks),
  );
}

export type BlockProgressStatus =
  | "pending"
  | "success"
  | "failed"
  | "retranslating";

/** 已结束的块计入 done：success 与 failed 都算完成，pending 与 retranslating 不算。 */
export function countFinishedBlocks(
  statuses: readonly BlockProgressStatus[],
): ProgressCount {
  const done = statuses.filter(
    (status) => status === "success" || status === "failed",
  ).length;
  return { done, total: statuses.length };
}
