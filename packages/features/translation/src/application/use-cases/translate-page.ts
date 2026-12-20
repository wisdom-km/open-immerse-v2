import type { Result } from "@oi/kernel";

import { translationCancelled } from "../cancel.js";
import type { TranslationCancel } from "../ports/translation-provider.js";
import { isTranslatableBlockKind } from "../../domain/block-scope.js";
import {
  aggregateBlockProgress,
  type TranslationProgress,
} from "../../domain/progress.js";
import { segmentBlocks } from "../../domain/segmenter.js";
import type {
  TranslateBlock,
  TranslateBlockError,
  TranslateBlockInput,
  TranslateBlockSuccess,
} from "./translate-block.js";

export type TranslatePageBlock = Omit<
  TranslateBlockInput,
  | "documentId"
  | "revisionId"
  | "currentRevisionId"
  | "jobId"
  | "vendorId"
  | "capability"
  | "providerId"
  | "modelId"
  | "targetLang"
  | "polish"
  | "mode"
  | "signal"
  | "version"
> &
  Readonly<{ version?: number }>;

export type TranslatePageInput = Readonly<{
  documentId: string;
  revisionId: string;
  currentRevisionId: string;
  jobId: string;
  vendorId: string;
  capability: string;
  providerId: string;
  modelId: string;
  targetLang: "zh-CN";
  polish: boolean;
  blocks: readonly TranslatePageBlock[];
  concurrency?: number;
  batchLimit?: number;
  hardLimit?: number;
  signal?: TranslationCancel;
  onProgress?: (progress: TranslationProgress) => void;
}>;

export type TranslatePageSuccess = Readonly<{
  reusedBlocks: number;
  queuedBlocks: number;
  failedBlocks: number;
  cancelled: boolean;
  results: readonly TranslateBlockSuccess[];
}>;

export type TranslatePage = (
  input: TranslatePageInput,
) => Promise<Result<TranslatePageSuccess, TranslateBlockError>>;

export function createTranslatePage(
  translateBlock: TranslateBlock,
): TranslatePage {
  return (input) => translatePage(translateBlock, input);
}

async function translatePage(
  translateBlock: TranslateBlock,
  input: TranslatePageInput,
): Promise<Result<TranslatePageSuccess, TranslateBlockError>> {
  const scoped = input.blocks.filter((block) =>
    isTranslatableBlockKind(block.blockKind),
  );
  const segmented = segmentBlocks(
    scoped.map((block) => ({
      id: block.sourceBlockId,
      text: block.sourceText,
    })),
    {
      batchLimit: input.batchLimit ?? 4000,
      hardLimit: input.hardLimit ?? 12000,
    },
  );
  const tooLong = new Set(segmented.tooLong.map((item) => item.id));
  const work = scoped.filter((block) => !tooLong.has(block.sourceBlockId));
  report(input, 0, work.length);
  const state = {
    reused: 0,
    failed: 0,
    done: 0,
    cancelled: false,
    results: [] as TranslateBlockSuccess[],
  };
  const error = await runPool(
    work,
    input.concurrency ?? 2,
    input.signal,
    async (block) => {
      const result = await translateBlock({
        ...block,
        documentId: input.documentId,
        revisionId: input.revisionId,
        currentRevisionId: input.currentRevisionId,
        jobId: input.jobId,
        vendorId: input.vendorId,
        capability: input.capability,
        providerId: input.providerId,
        modelId: input.modelId,
        targetLang: input.targetLang,
        polish: input.polish,
        version: block.version ?? 1,
        mode: "translatePage",
        ...(input.signal === undefined ? {} : { signal: input.signal }),
      });
      return result;
    },
    (result) => {
      if (!result.ok) {
        if (result.error.code === "cancelled") {
          state.cancelled = true;
          return "stop";
        }
        if (result.error.code === "budget_exhausted") {
          return "halt";
        }
        return "continue";
      }
      state.results.push(result.value);
      if (result.value.reusedCache) {
        state.reused += 1;
      }
      if (result.value.block.status === "failed") {
        state.failed += 1;
      }
      state.done += 1;
      report(input, state.done, work.length);
      return "continue";
    },
  );
  if (error !== undefined) {
    return { ok: false, error };
  }
  return {
    ok: true,
    value: {
      reusedBlocks: state.reused,
      queuedBlocks: work.length,
      failedBlocks: state.failed,
      cancelled: state.cancelled || translationCancelled(input.signal),
      results: state.results,
    },
  };
}

async function runPool<T>(
  items: readonly T[],
  concurrency: number,
  signal: TranslationCancel | undefined,
  worker: (
    item: T,
  ) => Promise<Result<TranslateBlockSuccess, TranslateBlockError>>,
  onResult: (
    result: Result<TranslateBlockSuccess, TranslateBlockError>,
  ) => "continue" | "stop" | "halt",
): Promise<TranslateBlockError | undefined> {
  const limit = concurrency < 1 ? 1 : concurrency;
  let next = 0;
  let halt: TranslateBlockError | undefined;
  const runners = Array.from({ length: Math.min(limit, items.length) }, () =>
    runWorker(),
  );
  await Promise.all(runners);
  return halt;

  async function runWorker(): Promise<void> {
    while (next < items.length) {
      if (halt !== undefined || translationCancelled(signal)) {
        return;
      }
      const index = next;
      next += 1;
      const item = items[index];
      if (item === undefined) {
        return;
      }
      const result = await worker(item);
      const action = onResult(result);
      if (action === "halt" && !result.ok) {
        halt = result.error;
        return;
      }
      if (action === "stop") {
        return;
      }
    }
  }
}

function report(input: TranslatePageInput, done: number, total: number): void {
  input.onProgress?.(
    aggregateBlockProgress(input.jobId, input.documentId, done, total),
  );
}
