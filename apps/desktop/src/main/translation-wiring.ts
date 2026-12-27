import { renderMarkdown } from "@oi/feature-markdown";
import {
  createGetBlocks,
  type GetBlocks,
  type RetranslateBlock,
  type TranslationStore,
} from "@oi/feature-translation";
import {
  applyTranslationMigrations,
  createSqliteTranslationStore,
} from "@oi/feature-translation/adapters";
import type { AppStorage } from "@oi/platform-node";

import type { DocumentPipelineLock } from "./document-pipeline-lock.js";
import type { PageAdopter } from "./ingest-local-types.js";
import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { createParseJobIds, type ParseJobIds } from "./parse-job-ids.js";
import type { DesktopRetranslateBlock } from "./reading-ports.js";
import { readCurrentBlocks } from "./translation-current-blocks.js";
import { readAdoptedDocumentBlocks } from "./translation-document-blocks.js";

export const getBlocksChannel = "translation.getBlocks";
export const retranslateBlockChannel = "translation.retranslateBlock";

export type TranslationHost = {
  readonly getBlocks: GetBlocks;
  readonly store: TranslationStore | null;
  readonly readBlocks: (input: {
    readonly documentId: string;
    readonly revisionId?: string;
    readonly sourceBlockIds?: readonly string[];
  }) => unknown;
  readonly retranslate: (payload: unknown) => Promise<unknown>;
  readonly close: () => void;
};

export type TranslationHostOptions = {
  readonly storage: AppStorage | null;
  readonly adopter: PageAdopter;
  readonly lock: DocumentPipelineLock;
  readonly store?: TranslationStore;
  readonly retranslateBlock?: DesktopRetranslateBlock;
  readonly documentExists?: (documentId: string) => boolean;
  readonly pageCountOf?: (documentId: string) => number | undefined;
  readonly providerConfigured?: () => boolean;
};

export function createTranslationHost(
  options: TranslationHostOptions,
): TranslationHost {
  const store = openStore(options);
  const jobIds = createParseJobIds("retranslate");
  const getBlocks = createGetBlocks({
    store: store ?? emptyStore(),
    markdown: {
      render(text, context) {
        return renderMarkdown(text, context);
      },
    },
  });
  return {
    getBlocks,
    store,
    readBlocks(input) {
      return readBlocks(options, getBlocks, input);
    },
    retranslate(payload) {
      return runRetranslate(options, jobIds, payload);
    },
    close() {
      return undefined;
    },
  };
}

export function translationCommandHandlers(
  host: TranslationHost,
): ReadonlyMap<string, IpcCommandHandler> {
  return new Map([
    [
      getBlocksChannel,
      (payload) => Promise.resolve(host.readBlocks(asGet(payload))),
    ],
    [retranslateBlockChannel, (payload) => host.retranslate(payload)],
  ]);
}

function readBlocks(
  options: TranslationHostOptions,
  getBlocks: GetBlocks,
  input: {
    readonly documentId: string;
    readonly revisionId?: string;
    readonly sourceBlockIds?: readonly string[];
  },
): unknown {
  const checked = checkDocument(options, input.documentId);
  if (checked !== undefined) {
    return checked;
  }
  if (input.revisionId === undefined) {
    return readAdoptedDocumentBlocks({
      adopter: options.adopter,
      getBlocks,
      documentId: input.documentId,
      ...(input.sourceBlockIds === undefined
        ? {}
        : { sourceBlockIds: input.sourceBlockIds }),
    });
  }
  const revisionId = resolveRevisionId(
    options.adopter,
    input.documentId,
    input.revisionId,
    input.sourceBlockIds,
  );
  if (revisionId === undefined) {
    return fail("not_found");
  }
  const view = readCurrentBlocks(options.adopter, input.documentId, revisionId);
  const result = getBlocks({
    documentId: input.documentId,
    revisionId,
    currentRevisionId: view.currentRevisionId,
    currentBlocks: view.currentBlocks,
    ...(input.sourceBlockIds === undefined
      ? {}
      : { sourceBlockIds: input.sourceBlockIds }),
  });
  if (!result.ok) {
    return {
      ok: false,
      error: {
        code: result.error.code,
        retryable: false,
        ...(result.error.code === "revision_stale"
          ? { detail: { currentRevisionId: result.error.currentRevisionId } }
          : {}),
      },
    };
  }
  return { ok: true, value: result.value };
}

function openStore(options: TranslationHostOptions): TranslationStore | null {
  if (options.store !== undefined) {
    return options.store;
  }
  if (options.storage === null) {
    return null;
  }
  applyTranslationMigrations(options.storage);
  return createSqliteTranslationStore(options.storage);
}

async function runRetranslate(
  options: TranslationHostOptions,
  jobIds: ParseJobIds,
  payload: unknown,
): Promise<unknown> {
  const request = asRetranslate(payload);
  if (request === null) {
    return fail("invalid_payload");
  }
  const checked = checkDocument(options, request.documentId);
  if (checked !== undefined) {
    return checked;
  }
  const jobId = jobIds.next();
  const abort = new AbortController();
  if (
    !options.lock.tryBegin(request.documentId, {
      jobId,
      abort,
      kind: "retranslate",
    })
  ) {
    return alreadyRetranslating();
  }
  try {
    return await retranslateHeld(options, request, jobId, abort.signal);
  } finally {
    options.lock.end(request.documentId, jobId);
  }
}

async function retranslateHeld(
  options: TranslationHostOptions,
  request: {
    readonly documentId: string;
    readonly revisionId?: string;
    readonly sourceBlockId: string;
  },
  jobId: string,
  signal: AbortSignal,
): Promise<unknown> {
  const current = currentBlock(options.adopter, request);
  if (current === null) {
    return fail("not_found");
  }
  const revisionId = request.revisionId ?? current.revisionId;
  if (current.revisionId !== revisionId) {
    return {
      ok: false,
      error: {
        code: "revision_stale",
        retryable: false,
        detail: { currentRevisionId: current.revisionId },
      },
    };
  }
  if (
    options.retranslateBlock === undefined ||
    options.providerConfigured?.() === false
  ) {
    return fail("provider_not_configured");
  }
  const result = await options.retranslateBlock({
    documentId: request.documentId,
    revisionId,
    currentRevisionId: current.revisionId,
    sourceBlockId: request.sourceBlockId,
    blockKind: current.kind,
    sourceText: current.text,
    jobId,
    vendorId: "unconfigured",
    capability: "translate",
    providerId: "unconfigured",
    modelId: "unconfigured",
    targetLang: "zh-CN",
    polish: false,
    contextBefore: "",
    contextAfter: "",
    signal,
  });
  return mapRetranslate(result);
}

function alreadyRetranslating(): unknown {
  return {
    ok: false,
    error: {
      code: "already_retranslating",
      retryable: false,
      detail: { version: 1 },
    },
  };
}

function currentBlock(
  adopter: PageAdopter,
  request: {
    readonly documentId: string;
    readonly sourceBlockId: string;
  },
): {
  readonly revisionId: string;
  readonly kind: Parameters<RetranslateBlock>[0]["blockKind"];
  readonly text: string;
} | null {
  const listed = adopter.listAdopted(request.documentId);
  if (!listed.ok) {
    return null;
  }
  for (const page of listed.value) {
    const block = page.blocks.find(
      (item) => item.blockId === request.sourceBlockId,
    );
    if (block !== undefined) {
      return {
        revisionId: page.revisionId,
        kind: sourceKind(block.kind),
        text: block.text ?? "",
      };
    }
  }
  return null;
}

function mapRetranslate(
  result: Awaited<ReturnType<DesktopRetranslateBlock>>,
): unknown {
  if (!result.ok) {
    if (result.error.code === "provider_not_configured") {
      return fail("provider_not_configured");
    }
    if (result.error.code === "already_retranslating") {
      return {
        ok: false,
        error: {
          code: "already_retranslating",
          retryable: false,
          detail: { version: result.error.version },
        },
      };
    }
    if (result.error.code === "revision_stale") {
      return {
        ok: false,
        error: {
          code: "revision_stale",
          retryable: false,
          detail: { currentRevisionId: result.error.currentRevisionId },
        },
      };
    }
    if (result.error.code === "cancelled") {
      return fail("cancelled");
    }
    if (
      result.error.code === "consent_required" ||
      result.error.code === "egress_refused"
    ) {
      return fail(result.error.code);
    }
    if (isDeclaredRetranslateCode(result.error.code)) {
      return fail(result.error.code);
    }
    return {
      ok: false,
      error: { code: "handler_threw", retryable: true },
    };
  }
  return { ok: true, value: { version: result.value.block.version } };
}

const declaredRetranslateCodes = new Set([
  "not_found",
  "provider_not_configured",
  "budget_exhausted",
  "budget_cap_unset",
  "consent_required",
  "egress_refused",
  "revision_stale",
  "block_not_translatable",
  "already_retranslating",
  "cancelled",
  "rejected",
]);

function isDeclaredRetranslateCode(code: string): boolean {
  return declaredRetranslateCodes.has(code);
}

function asGet(payload: unknown): {
  readonly documentId: string;
  readonly revisionId?: string;
  readonly sourceBlockIds?: readonly string[];
} {
  if (!isRecord(payload)) {
    return { documentId: "" };
  }
  const documentId =
    typeof payload.documentId === "string" ? payload.documentId : "";
  const revisionId =
    typeof payload.revisionId === "string" && payload.revisionId.length > 0
      ? payload.revisionId
      : undefined;
  const sourceBlockIds = Array.isArray(payload.sourceBlockIds)
    ? payload.sourceBlockIds.filter(
        (item): item is string => typeof item === "string",
      )
    : undefined;
  return {
    documentId,
    ...(revisionId === undefined ? {} : { revisionId }),
    ...(sourceBlockIds === undefined ? {} : { sourceBlockIds }),
  };
}

function asRetranslate(payload: unknown): {
  readonly documentId: string;
  readonly revisionId?: string;
  readonly sourceBlockId: string;
} | null {
  if (!isRecord(payload)) {
    return null;
  }
  if (
    typeof payload.documentId !== "string" ||
    typeof payload.sourceBlockId !== "string"
  ) {
    return null;
  }
  if (
    payload.revisionId !== undefined &&
    (typeof payload.revisionId !== "string" || payload.revisionId.length === 0)
  ) {
    return null;
  }
  return payload.revisionId === undefined
    ? {
        documentId: payload.documentId,
        sourceBlockId: payload.sourceBlockId,
      }
    : {
        documentId: payload.documentId,
        revisionId: payload.revisionId,
        sourceBlockId: payload.sourceBlockId,
      };
}

function resolveRevisionId(
  adopter: PageAdopter,
  documentId: string,
  revisionId: string | undefined,
  sourceBlockIds: readonly string[] | undefined,
): string | undefined {
  if (revisionId !== undefined) {
    return revisionId;
  }
  const listed = adopter.listAdopted(documentId);
  if (!listed.ok || listed.value.length === 0) {
    return undefined;
  }
  if (sourceBlockIds !== undefined && sourceBlockIds.length > 0) {
    for (const page of listed.value) {
      if (page.blocks.some((block) => sourceBlockIds.includes(block.blockId))) {
        return page.revisionId;
      }
    }
  }
  return listed.value[0]?.revisionId;
}

function checkDocument(
  options: TranslationHostOptions,
  documentId: string,
): unknown {
  if (documentId.length === 0) {
    return fail("invalid_payload");
  }
  if (
    options.documentExists !== undefined &&
    !options.documentExists(documentId)
  ) {
    return fail("not_found");
  }
  const pageCount = options.pageCountOf?.(documentId);
  if (pageCount !== undefined && pageCount < 1) {
    return fail("rejected");
  }
  return undefined;
}

function emptyStore(): TranslationStore {
  return {
    readBlock() {
      return undefined;
    },
    listBlockVersions() {
      return [];
    },
    listRevisionBlocks() {
      return [];
    },
    writeBlock() {
      return undefined;
    },
    readCache() {
      return undefined;
    },
    writeCache() {
      return undefined;
    },
  };
}

function sourceKind(
  kind: string,
): Parameters<RetranslateBlock>[0]["blockKind"] {
  if (
    kind === "caption" ||
    kind === "heading" ||
    kind === "paragraph" ||
    kind === "quote" ||
    kind === "footnote" ||
    kind === "list_item" ||
    kind === "table" ||
    kind === "figure" ||
    kind === "formula_inline" ||
    kind === "formula_display"
  ) {
    return kind;
  }
  return "other";
}

function fail(code: string): unknown {
  return { ok: false, error: { code, retryable: false } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
