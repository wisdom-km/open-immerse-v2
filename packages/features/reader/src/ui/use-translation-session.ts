import { useCallback, useEffect, useRef, useState } from "react";

import { watchConsentDialog } from "./consent-settle.js";
import type { ReaderClient } from "./reader-client.js";
import { isConsentStop } from "./translation-copy.js";
import { blocksMissing } from "./translation-read.js";
import type {
  TranslationBlock,
  TranslationPort,
  TranslationProgress,
} from "./translation-types.js";
import type { ReaderViewMode } from "./use-view-mode.js";

export type TranslationGate = {
  readonly ready: boolean;
  readonly configured: boolean;
};

export type TranslationSession = {
  readonly active: boolean;
  readonly blocks: readonly TranslationBlock[];
  readonly readFailed: boolean;
  readonly noticeCode: string;
  readonly progress: TranslationProgress | undefined;
  readonly cancelling: boolean;
  readonly busyIds: ReadonlySet<string>;
  readonly dismissNotice: () => void;
  readonly cancel: () => void;
  readonly retranslate: (sourceBlockId: string) => void;
};

const idle: TranslationSession = {
  active: false,
  blocks: [],
  readFailed: false,
  noticeCode: "",
  progress: undefined,
  cancelling: false,
  busyIds: new Set(),
  dismissNotice() {
    return undefined;
  },
  cancel() {
    return undefined;
  },
  retranslate() {
    return undefined;
  },
};

export function useTranslationSession(
  client: ReaderClient,
  documentId: string,
  mode: ReaderViewMode,
  gate: TranslationGate,
): TranslationSession {
  const port = client.translation;
  const active = port !== undefined && mode !== "original";
  const [blocks, setBlocks] = useState<readonly TranslationBlock[]>([]);
  const [readFailed, setReadFailed] = useState(false);
  const [noticeCode, setNoticeCode] = useState("");
  const [progress, setProgress] = useState<TranslationProgress | undefined>(
    undefined,
  );
  const [cancelling, setCancelling] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const jobRef = useRef<string | undefined>(undefined);
  const startLock = useRef(false);
  const cancelLock = useRef(false);
  const retranslateLock = useRef(new Set<string>());
  const consentWait = useRef<(() => void) | undefined>(undefined);

  const loadBlocks = useCallback(
    async (sourceBlockIds?: readonly string[]) => {
      if (port === undefined) {
        return undefined;
      }
      const result = await port.getBlocks(
        sourceBlockIds === undefined
          ? { documentId }
          : { documentId, sourceBlockIds },
      );
      if (!result.ok) {
        if (blocksMissing(result.code)) {
          setReadFailed(false);
          if (sourceBlockIds === undefined) {
            setBlocks([]);
          }
          return [];
        }
        setReadFailed(true);
        setNoticeCode(result.code);
        return undefined;
      }
      setReadFailed(false);
      setBlocks((prev) =>
        sourceBlockIds === undefined
          ? result.blocks
          : mergeBlocks(prev, result.blocks),
      );
      return result.blocks;
    },
    [documentId, port],
  );

  const liveRef = useRef(true);
  useEffect(() => {
    if (port === undefined || mode === "original") {
      consentWait.current?.();
      consentWait.current = undefined;
      setBlocks([]);
      setReadFailed(false);
      setNoticeCode("");
      setProgress(undefined);
      jobRef.current = undefined;
      return;
    }
    liveRef.current = true;
    const stopProgress = port.onProgress((payload) => {
      if (!liveRef.current || payload.documentId !== documentId) {
        return;
      }
      jobRef.current = payload.jobId;
      setNoticeCode((code) => (isConsentStop(code) ? "" : code));
      setProgress(payload.unit === "pages" ? payload : pagesProgress(payload));
      void loadBlocks();
    });
    const stopChanged = port.onBlockChanged((payload) => {
      if (!liveRef.current || payload.documentId !== documentId) {
        return;
      }
      void loadBlocks();
    });
    void (async () => {
      const loaded = await loadBlocks();
      if (
        !liveRef.current ||
        !gate.ready ||
        !gate.configured ||
        loaded === undefined
      ) {
        return;
      }
      if (!needsStart(loaded)) {
        return;
      }
      await startIfNeeded(
        port,
        documentId,
        startLock,
        jobRef,
        setNoticeCode,
        consentWait,
        () => liveRef.current,
        loadBlocks,
      );
    })();
    return () => {
      liveRef.current = false;
      consentWait.current?.();
      consentWait.current = undefined;
      stopProgress();
      stopChanged();
    };
  }, [
    active,
    client,
    documentId,
    gate.configured,
    gate.ready,
    loadBlocks,
    mode,
    port,
  ]);

  const dismissNotice = useCallback(() => {
    setNoticeCode("");
  }, []);

  const cancel = useCallback(() => {
    const jobId = jobRef.current ?? progress?.jobId;
    if (port === undefined || jobId === undefined || cancelLock.current) {
      return;
    }
    cancelLock.current = true;
    setCancelling(true);
    void port.cancelDocument({ jobId }).then((result) => {
      cancelLock.current = false;
      setCancelling(false);
      setProgress(undefined);
      jobRef.current = undefined;
      if (!result.ok) {
        setNoticeCode(result.code);
        void loadBlocks();
        return;
      }
      setNoticeCode("cancelled");
      void loadBlocks();
    });
  }, [loadBlocks, port, progress?.jobId]);

  const retranslate = useCallback(
    (sourceBlockId: string) => {
      if (port === undefined || retranslateLock.current.has(sourceBlockId)) {
        return;
      }
      retranslateLock.current.add(sourceBlockId);
      setBusyIds(new Set(retranslateLock.current));
      void port
        .retranslateBlock({ documentId, sourceBlockId })
        .then((result) => {
          retranslateLock.current.delete(sourceBlockId);
          setBusyIds(new Set(retranslateLock.current));
          if (!result.ok && result.code !== "already_retranslating") {
            setNoticeCode(result.code);
          }
        });
    },
    [documentId, port],
  );

  if (!active) {
    return idle;
  }
  return {
    active: true,
    blocks,
    readFailed,
    noticeCode,
    progress,
    cancelling,
    busyIds,
    dismissNotice,
    cancel,
    retranslate,
  };
}

async function startIfNeeded(
  port: TranslationPort,
  documentId: string,
  startLock: { current: boolean },
  jobRef: { current: string | undefined },
  setNoticeCode: (code: string) => void,
  consentWait: { current: (() => void) | undefined },
  live: () => boolean,
  loadBlocks: () => Promise<readonly TranslationBlock[] | undefined>,
): Promise<void> {
  if (startLock.current) {
    return;
  }
  startLock.current = true;
  const started = await port.startDocument({ documentId });
  startLock.current = false;
  if (!live()) {
    return;
  }
  if (!started.ok) {
    jobRef.current = undefined;
    if (started.code === "consent_required") {
      consentWait.current?.();
      const settled = { current: false };
      consentWait.current = watchConsentDialog(() => {
        if (!live() || settled.current) {
          return;
        }
        settled.current = true;
        void loadBlocks().then((blocks) => {
          if (!live()) {
            return;
          }
          if (blocks !== undefined && blocks.length > 0) {
            setNoticeCode("");
            return;
          }
          setNoticeCode("consent_required");
        });
      });
      return;
    }
    setNoticeCode(started.code);
    return;
  }
  jobRef.current = started.jobId;
  setNoticeCode("");
  await loadBlocks();
}

function needsStart(blocks: readonly TranslationBlock[]): boolean {
  if (blocks.length === 0) {
    return true;
  }
  return blocks.some((block) => block.display === "pending");
}

function mergeBlocks(
  prev: readonly TranslationBlock[],
  next: readonly TranslationBlock[],
): readonly TranslationBlock[] {
  if (next.length === 0) {
    return prev;
  }
  const byId = new Map(
    next.map((block) => [block.latest.sourceBlockId, block] as const),
  );
  const merged = prev.map(
    (block) => byId.get(block.latest.sourceBlockId) ?? block,
  );
  for (const block of next) {
    if (
      !prev.some(
        (item) => item.latest.sourceBlockId === block.latest.sourceBlockId,
      )
    ) {
      merged.push(block);
    }
  }
  return merged;
}

function pagesProgress(payload: TranslationProgress): TranslationProgress {
  return { ...payload, unit: "pages" };
}
