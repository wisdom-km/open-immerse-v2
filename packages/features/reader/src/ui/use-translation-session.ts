import { useCallback, useEffect, useRef, useState } from "react";

import type { ReaderClient } from "./reader-client.js";
import { isConsentStop, progressComplete } from "./translation-copy.js";
import { blocksMissing } from "./translation-read.js";
import { mergeBlocks, needsStart, startIfNeeded } from "./translation-start.js";
import type {
  TranslationBlock,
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
  const consentGranted = useRef(false);
  const liveRef = useRef(true);
  const loadSeq = useRef(0);
  const sessionGen = useRef(0);

  const loadBlocks = useCallback(
    async (sourceBlockIds?: readonly string[]) => {
      if (port === undefined) {
        return undefined;
      }
      const seq = loadSeq.current + 1;
      loadSeq.current = seq;
      const result = await port.getBlocks(
        sourceBlockIds === undefined
          ? { documentId }
          : { documentId, sourceBlockIds },
      );
      if (!liveRef.current) {
        return undefined;
      }
      const latest = seq === loadSeq.current;
      if (!result.ok) {
        if (blocksMissing(result.code)) {
          if (latest) {
            setReadFailed(false);
            if (sourceBlockIds === undefined) {
              setBlocks([]);
            }
          }
          return [];
        }
        if (latest) {
          setReadFailed(true);
          setNoticeCode(result.code);
        }
        return undefined;
      }
      if (latest) {
        setReadFailed(false);
        setBlocks((prev) =>
          sourceBlockIds === undefined
            ? result.blocks
            : mergeBlocks(prev, result.blocks),
        );
      }
      return result.blocks;
    },
    [documentId, port],
  );

  useEffect(() => {
    sessionGen.current += 1;
    const gen = sessionGen.current;
    startLock.current = false;
    cancelLock.current = false;
    consentGranted.current = false;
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
    const alive = (): boolean => liveRef.current && sessionGen.current === gen;
    const stopProgress = port.onProgress((payload) => {
      if (!alive() || payload.documentId !== documentId) {
        return;
      }
      consentGranted.current = true;
      jobRef.current = payload.jobId;
      setNoticeCode((code) => (isConsentStop(code) ? "" : code));
      if (progressComplete(payload.step, payload.done, payload.total)) {
        setProgress(undefined);
      } else {
        setProgress(payload);
      }
      void loadBlocks();
    });
    const stopChanged = port.onBlockChanged((payload) => {
      if (!alive() || payload.documentId !== documentId) {
        return;
      }
      consentGranted.current = true;
      void loadBlocks();
    });
    void (async () => {
      const loaded = await loadBlocks();
      if (!alive() || !gate.ready || !gate.configured || loaded === undefined) {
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
        alive,
        loadBlocks,
        consentGranted,
      );
    })();
    return () => {
      liveRef.current = false;
      startLock.current = false;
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
    setReadFailed(false);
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
      if (!liveRef.current) {
        return;
      }
      setCancelling(false);
      setProgress(undefined);
      jobRef.current = undefined;
      if (!result.ok) {
        if (result.code === "not_found") {
          void loadBlocks();
          return;
        }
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
          if (!liveRef.current) {
            return;
          }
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
