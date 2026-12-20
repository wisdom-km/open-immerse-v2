import {
  isTranslatableBlockKind,
  type SourceBlockKind,
} from "./block-scope.js";

export type BlockStatus = "success" | "failed" | "retranslating";

export type RetranslateLatest = Readonly<{
  status: BlockStatus;
  version: number;
}>;

export type RetranslateDecision =
  | Readonly<{
      ok: true;
      readCache: false;
      nextVersion: number;
    }>
  | Readonly<{
      ok: false;
      code: "block_not_translatable" | "already_retranslating";
      version?: number;
    }>;

export type RetranslateInput = Readonly<{
  blockKind: SourceBlockKind;
  latest: RetranslateLatest | null;
}>;

/** 单块重译不读缓存；已有 retranslating 版本时拒绝第二个任务。 */
export function decideRetranslate(
  input: RetranslateInput,
): RetranslateDecision {
  if (!isTranslatableBlockKind(input.blockKind)) {
    return { ok: false, code: "block_not_translatable" };
  }
  if (input.latest !== null && input.latest.status === "retranslating") {
    return {
      ok: false,
      code: "already_retranslating",
      version: input.latest.version,
    };
  }
  const nextVersion = input.latest === null ? 1 : input.latest.version + 1;
  return { ok: true, readCache: false, nextVersion };
}

/** translatePage 先查缓存；retranslateBlock 不读缓存。 */
export function shouldReadCache(
  mode: "translatePage" | "retranslateBlock",
): boolean {
  return mode === "translatePage";
}

/** 只有 success 进入可复用缓存。 */
export function shouldWriteCache(status: BlockStatus): boolean {
  return status === "success";
}
