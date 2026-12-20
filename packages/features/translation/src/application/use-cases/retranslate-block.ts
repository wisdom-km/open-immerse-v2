import type { Result } from "@oi/kernel";

import { buildBlockRecord } from "../block-record.js";
import type { TranslationClock } from "../ports/translation-clock.js";
import type { TranslationStore } from "../ports/translation-store.js";
import type { TranslationBlockKind } from "../../domain/cache-key.js";
import { decideRetranslate } from "../../domain/retranslate.js";
import type {
  TranslateBlock,
  TranslateBlockError,
  TranslateBlockInput,
  TranslateBlockSuccess,
} from "./translate-block.js";

export type RetranslateBlockInput = Omit<
  TranslateBlockInput,
  "mode" | "version"
>;

export type RetranslateBlockError =
  | TranslateBlockError
  | Readonly<{ code: "already_retranslating"; version: number }>;

export type RetranslateBlock = (
  input: RetranslateBlockInput,
) => Promise<Result<TranslateBlockSuccess, RetranslateBlockError>>;

export type RetranslateBlockDeps = Readonly<{
  store: TranslationStore;
  clock: TranslationClock;
  translateBlock: TranslateBlock;
}>;

export function createRetranslateBlock(
  deps: RetranslateBlockDeps,
): RetranslateBlock {
  return (input) => retranslateBlock(deps, input);
}

async function retranslateBlock(
  deps: RetranslateBlockDeps,
  input: RetranslateBlockInput,
): Promise<Result<TranslateBlockSuccess, RetranslateBlockError>> {
  const versions = deps.store.listBlockVersions(
    input.documentId,
    input.revisionId,
    input.sourceBlockId,
  );
  const latest = versions.reduce<(typeof versions)[number] | undefined>(
    (best, item) =>
      best === undefined || item.version > best.version ? item : best,
    undefined,
  );
  const decision = decideRetranslate({
    blockKind: input.blockKind,
    latest:
      latest === undefined
        ? null
        : { status: latest.status, version: latest.version },
  });
  if (!decision.ok) {
    if (decision.code === "already_retranslating") {
      return {
        ok: false,
        error: {
          code: "already_retranslating",
          version: decision.version ?? latest?.version ?? 1,
        },
      };
    }
    return { ok: false, error: { code: "block_not_translatable" } };
  }
  writeRetranslating(deps, input, decision.nextVersion, latest);
  try {
    const result = await deps.translateBlock({
      ...input,
      version: decision.nextVersion,
      mode: "retranslateBlock",
    });
    if (!result.ok) {
      abandonRetranslating(deps, input, decision.nextVersion);
    }
    return result;
  } catch (error) {
    abandonRetranslating(deps, input, decision.nextVersion);
    throw error;
  }
}

function abandonRetranslating(
  deps: RetranslateBlockDeps,
  input: RetranslateBlockInput,
  version: number,
): void {
  if (input.currentRevisionId !== input.revisionId) {
    return;
  }
  const current = deps.store.readBlock(
    input.documentId,
    input.revisionId,
    input.sourceBlockId,
    version,
  );
  if (current === undefined || current.status !== "retranslating") {
    return;
  }
  deps.store.writeBlock(
    buildBlockRecord({
      documentId: input.documentId,
      revisionId: input.revisionId,
      sourceBlockId: input.sourceBlockId,
      blockKind: input.blockKind as TranslationBlockKind,
      version,
      status: "failed",
      failureKind: null,
      markdown: null,
      crops: [],
      providerId: input.providerId,
      modelId: input.modelId,
      cacheKey: current.cacheKey,
      formulaDigest: current.formulaDigest,
      check: { result: "not_run", codes: [] },
      updatedAt: deps.clock.nowIso(),
    }),
  );
}

function writeRetranslating(
  deps: RetranslateBlockDeps,
  input: RetranslateBlockInput,
  version: number,
  latest: ReturnType<TranslationStore["listBlockVersions"]>[number] | undefined,
): void {
  if (input.currentRevisionId !== input.revisionId) {
    return;
  }
  deps.store.writeBlock(
    buildBlockRecord({
      documentId: input.documentId,
      revisionId: input.revisionId,
      sourceBlockId: input.sourceBlockId,
      blockKind: input.blockKind as TranslationBlockKind,
      version,
      status: "retranslating",
      failureKind: null,
      markdown: latest?.markdown ?? null,
      crops: latest?.crops ?? [],
      providerId: input.providerId,
      modelId: input.modelId,
      cacheKey: latest?.cacheKey ?? "pending",
      formulaDigest: latest?.formulaDigest ?? "pending",
      check: { result: "not_run", codes: [] },
      updatedAt: deps.clock.nowIso(),
    }),
  );
}
