import {
  createTranslateBlock,
  createTranslatePage,
  isTranslatableBlockKind,
  type GlossaryProvider,
  type SourceBlockKind,
  type TranslationClock,
  type TranslationDelay,
  type TranslationStore,
} from "@oi/feature-translation";
import { createLlmTranslationProvider } from "@oi/feature-translation/adapters";
import type { LlmMultimodalProviderDeps } from "@oi/feature-parsing";

import type {
  AdoptedBlockView,
  IngestCancel,
  IngestPortFailure,
  PageTranslationStatus,
  TranslationScheduler,
} from "./ingest-local-types.js";
import { createParseJobIds, type ParseJobIds } from "./parse-job-ids.js";
import type { ProviderTransportResolution } from "./provider-transport-wiring.js";
import { isGlossaryReadError } from "./terms-glossary.js";

const DEFAULT_CONCURRENCY = 2;
const SOURCE_KINDS: ReadonlySet<string> = new Set([
  "caption",
  "heading",
  "paragraph",
  "quote",
  "footnote",
  "list_item",
  "table",
  "figure",
  "formula_inline",
  "formula_display",
]);

export type TranslationSchedulerDeps = Readonly<{
  resolveTransport: () => ProviderTransportResolution;
  budget: LlmMultimodalProviderDeps["budget"];
  store: TranslationStore;
  glossary?: GlossaryProvider;
  clock?: TranslationClock;
  delay?: TranslationDelay;
  jobIds?: ParseJobIds;
  concurrency?: number;
  adoptedBlocksOf?: (
    documentId: string,
    revisionId: string,
  ) => readonly AdoptedBlockView[] | undefined;
}>;

export function createTranslationScheduler(
  deps: TranslationSchedulerDeps,
): TranslationScheduler {
  const jobIds = deps.jobIds ?? createParseJobIds("translate");
  const expected = new Map<string, readonly string[]>();
  return {
    status(input) {
      return readStatus(deps, expected, input);
    },
    translatePage(input) {
      return translateAdoptedPage(deps, jobIds, expected, input);
    },
  };
}

async function translateAdoptedPage(
  deps: TranslationSchedulerDeps,
  jobIds: ParseJobIds,
  expected: Map<string, readonly string[]>,
  input: Parameters<TranslationScheduler["translatePage"]>[0],
): Promise<
  | { ok: true; value: PageTranslationStatus }
  | { ok: false; error: IngestPortFailure }
> {
  if (cancelled(input.signal)) {
    return { ok: false, error: portFailure("cancelled") };
  }
  const resolved = deps.resolveTransport();
  if (resolved.status === "unconfigured") {
    return { ok: false, error: portFailure("provider_not_configured") };
  }
  const blocks = pageBlocks(input.blocks);
  expected.set(
    revisionKey(input.documentId, input.revisionId),
    blockIds(blocks),
  );
  let translated;
  try {
    translated = await runTranslatePage(deps, jobIds, resolved, input, blocks);
  } catch (error) {
    if (isGlossaryReadError(error)) {
      return { ok: false, error: portFailure("provider_failed") };
    }
    throw error;
  }
  if (!translated.ok) {
    return { ok: false, error: mapTranslateError(translated.error.code) };
  }
  if (translated.value.cancelled || cancelled(input.signal)) {
    return { ok: false, error: portFailure("cancelled") };
  }
  return {
    ok: true,
    value: statusFromStored(deps.store, input, blockIds(blocks)),
  };
}

async function runTranslatePage(
  deps: TranslationSchedulerDeps,
  jobIds: ParseJobIds,
  resolved: Extract<ProviderTransportResolution, { status: "ready" }>,
  input: Parameters<TranslationScheduler["translatePage"]>[0],
  blocks: ReturnType<typeof pageBlocks>,
) {
  const provider = createLlmTranslationProvider({
    chat: resolved.chat,
  });
  const page = createTranslatePage(
    createTranslateBlock({
      store: deps.store,
      provider,
      budget: deps.budget,
      glossary: deps.glossary ?? emptyGlossary(),
      clock: deps.clock ?? systemClock(),
      delay: deps.delay ?? immediateDelay(),
    }),
  );
  return page({
    documentId: input.documentId,
    revisionId: input.revisionId,
    currentRevisionId: input.revisionId,
    jobId: jobIds.next(),
    vendorId: resolved.vendorId,
    capability: resolved.capability,
    providerId: resolved.vendorId,
    modelId: resolved.modelId,
    targetLang: "zh-CN",
    polish: false,
    blocks,
    concurrency: deps.concurrency ?? DEFAULT_CONCURRENCY,
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
}

function pageBlocks(blocks: readonly AdoptedBlockView[]) {
  return blocks.map((block, index) => ({
    sourceBlockId: block.blockId,
    blockKind: sourceKind(block.kind),
    sourceText: block.text ?? "",
    contextBefore: blocks[index - 1]?.text ?? "",
    contextAfter: blocks[index + 1]?.text ?? "",
  }));
}

function readStatus(
  deps: TranslationSchedulerDeps,
  expected: Map<string, readonly string[]>,
  input: { readonly documentId: string; readonly revisionId: string },
): { ok: true; value: PageTranslationStatus } {
  const key = revisionKey(input.documentId, input.revisionId);
  const held = expected.get(key);
  const ids = held ?? expectedFromAdopted(deps, expected, input, key);
  return {
    ok: true,
    value: statusFromStored(deps.store, input, ids),
  };
}

function expectedFromAdopted(
  deps: TranslationSchedulerDeps,
  expected: Map<string, readonly string[]>,
  input: { readonly documentId: string; readonly revisionId: string },
  key: string,
): readonly string[] | undefined {
  const blocks = deps.adoptedBlocksOf?.(input.documentId, input.revisionId);
  if (blocks === undefined) {
    return undefined;
  }
  const ids = blockIds(pageBlocks(blocks));
  expected.set(key, ids);
  return ids;
}

function statusFromStored(
  store: TranslationStore,
  input: { readonly documentId: string; readonly revisionId: string },
  expectedIds: readonly string[] | undefined,
): PageTranslationStatus {
  const stored = latestBlocks(
    store.listRevisionBlocks(input.documentId, input.revisionId),
  );
  const failed = stored.filter((block) => block.status === "failed");
  if (failed.length > 0) {
    return {
      complete: false,
      failed: true,
      retryable: failed.some((block) => block.failureKind === "network"),
    };
  }
  if (expectedIds === undefined) {
    return { complete: false, failed: false, retryable: false };
  }
  const done = new Set<string>(
    stored
      .filter((block) => block.status === "success")
      .map((block) => block.sourceBlockId),
  );
  const complete = expectedIds.every((id) => done.has(id));
  return { complete, failed: false, retryable: false };
}

function latestBlocks<
  T extends { readonly sourceBlockId: string; readonly version: number },
>(stored: readonly T[]): T[] {
  const latest = new Map<string, T>();
  for (const block of stored) {
    const current = latest.get(block.sourceBlockId);
    if (current === undefined || block.version > current.version) {
      latest.set(block.sourceBlockId, block);
    }
  }
  return [...latest.values()];
}

function blockIds(blocks: ReturnType<typeof pageBlocks>): readonly string[] {
  return blocks
    .filter((block) => isTranslatableBlockKind(block.blockKind))
    .map((block) => block.sourceBlockId);
}

function sourceKind(kind: AdoptedBlockView["kind"]): SourceBlockKind {
  return SOURCE_KINDS.has(kind) ? (kind as SourceBlockKind) : "other";
}

function mapTranslateError(
  code:
    | "block_not_translatable"
    | "budget_exhausted"
    | "cancelled"
    | "revision_stale",
): IngestPortFailure {
  if (code === "budget_exhausted") {
    return portFailure("budget_exhausted");
  }
  if (code === "cancelled") {
    return portFailure("cancelled");
  }
  return portFailure("rejected");
}

function cancelled(signal: IngestCancel | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function portFailure(code: IngestPortFailure["code"]): IngestPortFailure {
  return { code, retryable: false };
}

function revisionKey(documentId: string, revisionId: string): string {
  return `${documentId}\0${revisionId}`;
}

function emptyGlossary(): GlossaryProvider {
  return { entriesFor: () => Promise.resolve([]) };
}

function systemClock(): TranslationClock {
  return { nowIso: () => new Date().toISOString() };
}

function immediateDelay(): TranslationDelay {
  return { wait: () => Promise.resolve() };
}
