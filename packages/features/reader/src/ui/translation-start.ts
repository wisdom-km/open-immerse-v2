import { watchConsentDialog } from "./consent-settle.js";
import type { TranslationBlock, TranslationPort } from "./translation-types.js";

export const CONSENT_GRACE_MS = 400;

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
  startLock.current = false;
  if (!live()) {
    return;
  }
  if (!started.ok) {
    jobRef.current = undefined;
    if (started.code === "consent_required") {
      consentGranted.current = false;
      consentWait.current?.();
      const settled = { current: false };
      consentWait.current = watchConsentDialog(() => {
        if (!live() || settled.current) {
          return;
        }
        settled.current = true;
        void settleConsent(live, loadBlocks, consentGranted, setNoticeCode);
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

async function settleConsent(
  live: () => boolean,
  loadBlocks: () => Promise<readonly TranslationBlock[] | undefined>,
  consentGranted: { current: boolean },
  setNoticeCode: (code: string) => void,
): Promise<void> {
  const blocks = await loadBlocks();
  if (!live()) {
    return;
  }
  if (allowed(consentGranted, blocks)) {
    setNoticeCode("");
    return;
  }
  await wait(CONSENT_GRACE_MS);
  if (!live()) {
    return;
  }
  const again = await loadBlocks();
  if (!live()) {
    return;
  }
  if (allowed(consentGranted, again)) {
    setNoticeCode("");
    return;
  }
  setNoticeCode("consent_required");
}

function allowed(
  consentGranted: { current: boolean },
  blocks: readonly TranslationBlock[] | undefined,
): boolean {
  return consentGranted.current || (blocks !== undefined && blocks.length > 0);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
