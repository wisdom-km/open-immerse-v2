import type {
  BudgetGate,
  Reservation,
  StoredTranslationBlock,
  UsageReport,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { translationCancelled } from "../cancel.js";
import { buildBlockRecord } from "../block-record.js";
import { finishTranslation } from "../finish-translation.js";
import type { GlossaryProvider } from "../ports/glossary-provider.js";
import type { TranslationClock } from "../ports/translation-clock.js";
import type { TranslationDelay } from "../ports/translation-delay.js";
import type {
  TranslationCancel,
  TranslationProvider,
  TranslationProviderFailure,
} from "../ports/translation-provider.js";
import type { TranslationStore } from "../ports/translation-store.js";
import { prepareBlock, type PreparedBlock } from "../prepare-block.js";
import {
  isTranslatableBlockKind,
  type SourceBlockKind,
} from "../../domain/block-scope.js";
import type { TranslationBlockKind } from "../../domain/cache-key.js";
import {
  classifyTranslationFailure,
  type TranslationFailureKind,
} from "../../domain/failure-kind.js";
import {
  IDENTITY_MODEL_ID,
  IDENTITY_PROVIDER_ID,
  isIdentityBlock,
} from "../../domain/identity-block.js";
import type { FormulaProtectInput } from "../../domain/placeholder.js";
import { buildTranslatePrompt } from "../../domain/prompts/translate-block.js";
import { decideRetry } from "../../domain/retry-policy.js";
import { shouldReadCache, shouldWriteCache } from "../../domain/retranslate.js";

export type TranslateBlockMode = "translatePage" | "retranslateBlock";

export type TranslateBlockInput = Readonly<{
  documentId: string;
  revisionId: string;
  currentRevisionId: string;
  sourceBlockId: string;
  blockKind: SourceBlockKind;
  sourceText: string;
  formulas?: readonly FormulaProtectInput[];
  version: number;
  jobId: string;
  vendorId: string;
  capability: string;
  providerId: string;
  modelId: string;
  targetLang: "zh-CN";
  polish: boolean;
  contextBefore: string;
  contextAfter: string;
  mode: TranslateBlockMode;
  hardLimit?: number;
  signal?: TranslationCancel;
}>;

export type TranslateBlockError =
  | Readonly<{ code: "block_not_translatable" }>
  | Readonly<{ code: "budget_exhausted" }>
  | Readonly<{ code: "cancelled" }>
  | Readonly<{ code: "revision_stale"; currentRevisionId: string }>;

export type TranslateBlockSuccess = Readonly<{
  block: StoredTranslationBlock;
  reusedCache: boolean;
  requested: boolean;
}>;

export type TranslateBlockDeps = Readonly<{
  store: TranslationStore;
  provider: TranslationProvider;
  budget: BudgetGate;
  glossary: GlossaryProvider;
  clock: TranslationClock;
  delay: TranslationDelay;
}>;

export type TranslateBlock = (
  input: TranslateBlockInput,
) => Promise<Result<TranslateBlockSuccess, TranslateBlockError>>;

export function createTranslateBlock(deps: TranslateBlockDeps): TranslateBlock {
  return (input) => translateBlock(deps, input);
}

async function translateBlock(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
): Promise<Result<TranslateBlockSuccess, TranslateBlockError>> {
  if (translationCancelled(input.signal)) {
    return { ok: false, error: { code: "cancelled" } };
  }
  if (!isTranslatableBlockKind(input.blockKind)) {
    return { ok: false, error: { code: "block_not_translatable" } };
  }
  const glossary = await deps.glossary.entriesFor(input.documentId);
  const prepared = prepareBlock({
    sourceText: input.sourceText,
    blockKind: input.blockKind,
    glossary,
    providerId: input.providerId,
    modelId: input.modelId,
    targetLang: input.targetLang,
    polish: input.polish,
    contextBefore: input.contextBefore,
    contextAfter: input.contextAfter,
    ...(input.formulas === undefined ? {} : { formulas: input.formulas }),
  });
  if (input.sourceText.length > (input.hardLimit ?? 12000)) {
    return writeTooLong(deps, input, prepared);
  }
  if (isIdentityBlock(prepared.placeholderText)) {
    return writeIdentity(deps, input, prepared);
  }
  const cached = readCached(deps, input, prepared);
  if (cached !== undefined) {
    return cached;
  }
  return requestAndWrite(deps, input, prepared);
}

function readCached(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
): Result<TranslateBlockSuccess, TranslateBlockError> | undefined {
  if (!shouldReadCache(input.mode)) {
    return undefined;
  }
  const cached = deps.store.readCache(prepared.cacheKey);
  if (cached === undefined) {
    return undefined;
  }
  const block = persistSuccess(deps, input, prepared, {
    markdown: cached.markdown,
    crops: cached.crops,
    providerId: cached.model.providerId,
    modelId: cached.model.modelId,
    check: cached.check,
  });
  return {
    ok: true,
    value: { block, reusedCache: true, requested: false },
  };
}

function writeTooLong(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
): Result<TranslateBlockSuccess, TranslateBlockError> {
  const block = persistFailure(deps, input, prepared, null, ["block_too_long"]);
  return {
    ok: true,
    value: { block, reusedCache: false, requested: false },
  };
}

function writeIdentity(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
): Result<TranslateBlockSuccess, TranslateBlockError> {
  const finished = finishTranslation(
    prepared.placeholderText,
    prepared.placeholderText,
    prepared.fragments,
  );
  if (!finished.ok) {
    const block = persistFailure(deps, input, prepared, "check_failed", [
      ...finished.codes,
    ]);
    return {
      ok: true,
      value: { block, reusedCache: false, requested: false },
    };
  }
  const block = persistSuccess(deps, input, prepared, {
    markdown: finished.markdown,
    crops: finished.crops,
    providerId: IDENTITY_PROVIDER_ID,
    modelId: IDENTITY_MODEL_ID,
    check: { result: "passed", codes: [] },
  });
  return {
    ok: true,
    value: { block, reusedCache: false, requested: false },
  };
}

async function requestAndWrite(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
): Promise<Result<TranslateBlockSuccess, TranslateBlockError>> {
  let attempt = 1;
  for (;;) {
    if (translationCancelled(input.signal)) {
      return { ok: false, error: { code: "cancelled" } };
    }
    const reserved = await deps.budget.reserve({
      vendorId: input.vendorId,
      capability: input.capability,
      jobId: reservationJobId(input, attempt) as Parameters<
        BudgetGate["reserve"]
      >[0]["jobId"],
      documentId: input.documentId,
      requests: 1,
      pages: 0,
      tokens: 0,
    });
    if (!reserved.ok) {
      return { ok: false, error: { code: "budget_exhausted" } };
    }
    const finished = await settleReservedAttempt(
      deps,
      input,
      prepared,
      reserved.value,
      attempt,
    );
    if (finished !== undefined) {
      return finished;
    }
    attempt += 1;
  }
}

type AttemptOutcome =
  | Readonly<{
      kind: "success";
      usage: UsageReport;
      value: TranslateBlockSuccess;
    }>
  | Readonly<{ kind: "cancelled" }>
  | Readonly<{
      kind: "failed";
      sent: boolean;
      classified: ReturnType<typeof classifyTranslationFailure>;
      providerKind: TranslationProviderFailure["kind"] extends infer K
        ? K extends "cancelled" | "unparseable_output"
          ? null
          : TranslationProviderFailure["kind"] | null
        : null;
      retryable: boolean;
      retryAfterMs: number | null;
      failureKind: TranslationFailureKind;
      codes: readonly string[];
    }>;

async function callProvider(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
  reservation: Reservation,
): Promise<AttemptOutcome> {
  if (translationCancelled(input.signal)) {
    return { kind: "cancelled" };
  }
  const prompt = buildTranslatePrompt({
    placeholderText: prepared.placeholderText,
    blockKind: input.blockKind as TranslationBlockKind,
    targetLang: input.targetLang,
    glossaryHits: prepared.glossaryHits,
    contextBefore: input.contextBefore,
    contextAfter: input.contextAfter,
  });
  const translated = await deps.provider.translate(
    { prompt, reservation },
    input.signal,
  );
  if (translationCancelled(input.signal) || isCancelled(translated)) {
    return { kind: "cancelled" };
  }
  if (!translated.ok) {
    return failedAttempt(translated.error);
  }
  const finished = finishTranslation(
    prepared.placeholderText,
    translated.value.text,
    prepared.fragments,
  );
  if (!finished.ok) {
    return {
      kind: "failed",
      sent: true,
      classified: classifyTranslationFailure({ kind: "integrity_check" }),
      providerKind: null,
      retryable: false,
      retryAfterMs: null,
      failureKind: "check_failed",
      codes: finished.codes,
    };
  }
  const block = persistSuccess(deps, input, prepared, {
    markdown: finished.markdown,
    crops: finished.crops,
    providerId: input.providerId,
    modelId: input.modelId,
    check: { result: "passed", codes: [] },
  });
  return {
    kind: "success",
    usage: translated.value.usage,
    value: { block, reusedCache: false, requested: true },
  };
}

function failedAttempt(error: TranslationProviderFailure): AttemptOutcome {
  if (error.kind === "cancelled") {
    return { kind: "cancelled" };
  }
  if (error.kind === "unparseable_output") {
    return {
      kind: "failed",
      sent: true,
      classified: classifyTranslationFailure({ kind: "unparseable_output" }),
      providerKind: null,
      retryable: error.retryable,
      retryAfterMs: error.retryAfterMs,
      failureKind: "model_error",
      codes: ["unparseable_output"],
    };
  }
  const classified = classifyTranslationFailure({
    kind: "provider",
    providerKind: error.kind,
  });
  const failureKind =
    classified.kind === "block" ? classified.failureKind : "model_error";
  return {
    kind: "failed",
    sent: true,
    classified,
    providerKind: error.kind,
    retryable: error.retryable,
    retryAfterMs: error.retryAfterMs,
    failureKind,
    codes: [error.kind],
  };
}

function isCancelled(
  result: Result<unknown, TranslationProviderFailure>,
): boolean {
  return !result.ok && result.error.kind === "cancelled";
}

async function closeFailedReservation(
  deps: TranslateBlockDeps,
  reservation: Reservation,
  sent: boolean,
): Promise<void> {
  if (sent) {
    await deps.budget.settle(reservation.id, {
      requests: 1,
      pages: 0,
      tokens: "unknown",
    });
    return;
  }
  await deps.budget.release(reservation.id);
}

function persistSuccess(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
  payload: Readonly<{
    markdown: string;
    crops: StoredTranslationBlock["crops"];
    providerId: string;
    modelId: string;
    check: StoredTranslationBlock["check"];
  }>,
): StoredTranslationBlock {
  const block = buildBlockRecord({
    documentId: input.documentId,
    revisionId: input.revisionId,
    sourceBlockId: input.sourceBlockId,
    blockKind: input.blockKind as TranslationBlockKind,
    version: input.version,
    status: "success",
    failureKind: null,
    markdown: payload.markdown,
    crops: payload.crops,
    providerId: payload.providerId,
    modelId: payload.modelId,
    cacheKey: prepared.cacheKey,
    formulaDigest: prepared.formulaDigest,
    check: payload.check,
    updatedAt: deps.clock.nowIso(),
  });
  if (shouldWriteCache(block.status)) {
    deps.store.writeCache({
      cacheKey: prepared.cacheKey,
      markdown: payload.markdown,
      crops: payload.crops,
      check: payload.check,
      model: block.model,
      createdAt: block.updatedAt,
    });
  }
  writeIfCurrent(deps, input, block);
  return block;
}

async function settleReservedAttempt(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
  reservation: Reservation,
  attempt: number,
): Promise<Result<TranslateBlockSuccess, TranslateBlockError> | undefined> {
  let closed = false;
  try {
    const outcome = await callProvider(deps, input, prepared, reservation);
    if (outcome.kind === "cancelled") {
      await deps.budget.release(reservation.id);
      closed = true;
      return { ok: false, error: { code: "cancelled" } };
    }
    if (outcome.kind === "success") {
      await deps.budget.settle(reservation.id, outcome.usage);
      closed = true;
      return { ok: true, value: outcome.value };
    }
    await closeFailedReservation(deps, reservation, outcome.sent);
    closed = true;
    const retry = decideRetry({
      attempt,
      classified: outcome.classified,
      providerKind: outcome.providerKind,
      retryable: outcome.retryable,
      retryAfterMs: outcome.retryAfterMs,
      idempotent: deps.provider.capabilities().idempotent,
    });
    if (!retry.retry) {
      const block = persistFailure(
        deps,
        input,
        prepared,
        outcome.failureKind,
        outcome.codes,
      );
      return {
        ok: true,
        value: { block, reusedCache: false, requested: outcome.sent },
      };
    }
    await deps.delay.wait(retry.delayMs, input.signal);
    return undefined;
  } finally {
    if (!closed) {
      await deps.budget.release(reservation.id);
    }
  }
}

function reservationJobId(input: TranslateBlockInput, attempt: number): string {
  return `${input.jobId}:${input.sourceBlockId}:v${String(input.version)}:a${String(attempt)}`;
}

function persistFailure(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  prepared: PreparedBlock,
  failureKind: TranslationFailureKind | null,
  codes: readonly string[],
): StoredTranslationBlock {
  const block = buildBlockRecord({
    documentId: input.documentId,
    revisionId: input.revisionId,
    sourceBlockId: input.sourceBlockId,
    blockKind: input.blockKind as TranslationBlockKind,
    version: input.version,
    status: "failed",
    failureKind,
    markdown: null,
    crops: [],
    providerId: input.providerId,
    modelId: input.modelId,
    cacheKey: prepared.cacheKey,
    formulaDigest: prepared.formulaDigest,
    check: { result: "failed", codes },
    updatedAt: deps.clock.nowIso(),
  });
  writeIfCurrent(deps, input, block);
  return block;
}

function writeIfCurrent(
  deps: TranslateBlockDeps,
  input: TranslateBlockInput,
  block: StoredTranslationBlock,
): void {
  if (input.currentRevisionId !== input.revisionId) {
    return;
  }
  deps.store.writeBlock(block);
}
