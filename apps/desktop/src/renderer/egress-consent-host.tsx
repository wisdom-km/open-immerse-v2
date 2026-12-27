import { useEffect, useState, type ReactElement } from "react";

import {
  CONSENT_ANSWER_FAILED,
  EgressConsentDialog,
} from "./egress-consent-dialog.js";
import { readSettingsOi, type EgressConsentRequired } from "./settings-oi.js";

export function EgressConsentHost(): ReactElement | null {
  const [queue, setQueue] = useState<readonly EgressConsentRequired[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const current = queue[0];
  useEffect(() => {
    const settings = readSettingsOi();
    if (settings === undefined) {
      return;
    }
    if (typeof settings.onEgressConsentRequired !== "function") {
      return;
    }
    return settings.onEgressConsentRequired((next) => {
      setQueue((prev) => enqueueConsent(prev, next));
    });
  }, []);
  useEffect(() => {
    setError("");
    setBusy(false);
  }, [current?.requestId]);
  if (current === undefined) {
    return null;
  }
  return (
    <EgressConsentDialog
      key={current.requestId}
      payload={current}
      error={error}
      busy={busy}
      onDeny={() => {
        void answer(current.requestId, false, setQueue, setError, setBusy);
      }}
      onAllow={() => {
        void answer(current.requestId, true, setQueue, setError, setBusy);
      }}
      onDismiss={() => {
        void answer(current.requestId, null, setQueue, setError, setBusy);
      }}
    />
  );
}

export function enqueueConsent(
  queue: readonly EgressConsentRequired[],
  next: EgressConsentRequired,
): readonly EgressConsentRequired[] {
  if (queue.some((item) => item.requestId === next.requestId)) {
    return queue;
  }
  return [...queue, next];
}

async function answer(
  requestId: string,
  granted: boolean | null,
  setQueue: (
    update: (
      prev: readonly EgressConsentRequired[],
    ) => readonly EgressConsentRequired[],
  ) => void,
  setError: (value: string) => void,
  setBusy: (value: boolean) => void,
): Promise<void> {
  const settings = readSettingsOi();
  if (settings === undefined) {
    setError(CONSENT_ANSWER_FAILED);
    return;
  }
  setBusy(true);
  const result = await settings.answerEgressConsent({ requestId, granted });
  setBusy(false);
  if (!result.ok) {
    setError(CONSENT_ANSWER_FAILED);
    return;
  }
  setError("");
  setQueue((prev) => prev.filter((item) => item.requestId !== requestId));
}
