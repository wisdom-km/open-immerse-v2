import { subscribeEgressConsentDecision } from "./egress-consent-decision.js";
import type { TranslationBlock, TranslationPort } from "./translation-types.js";

export function needsStart(blocks: readonly TranslationBlock[]): boolean {
  if (blocks.length === 0) {
    return true;
  }
  return blocks.some((block) => block.display === "pending");
}

export function mergeBlocks(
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

export async function startIfNeeded(
  port: TranslationPort,
  documentId: string,
  startLock: { current: boolean },
  jobRef: { current: string | undefined },
  setNoticeCode: (code: string) => void,
  consentWait: { current: (() => void) | undefined },
  live: () => boolean,
  loadBlocks: () => Promise<readonly TranslationBlock[] | undefined>,
  consentGranted: { current: boolean },
): Promise<void> {
  if (startLock.current) {
    return;
  }
  startLock.current = true;
  const started = await port.startDocument({ documentId });
  if (!live()) {
    return;
  }
  startLock.current = false;
  if (!started.ok) {
    jobRef.current = undefined;
    if (started.code === "consent_required") {
      consentGranted.current = false;
      consentWait.current?.();
      consentWait.current = subscribeEgressConsentDecision((granted) => {
        if (!live()) {
          return;
        }
        consentWait.current?.();
        consentWait.current = undefined;
        if (granted === true) {
          consentGranted.current = true;
          setNoticeCode("");
          void loadBlocks();
          return;
        }
        setNoticeCode(
          granted === false ? "egress_refused" : "consent_required",
        );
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
