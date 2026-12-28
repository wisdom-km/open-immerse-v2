import { publishEgressConsentDecision } from "@oi/feature-reader/ui";
import { useEffect, useRef, useState, type ReactElement } from "react";

import {
  CONSENT_ANSWER_FAILED,
  EgressConsentDialog,
} from "./egress-consent-dialog.js";
import { readSettingsOi, type EgressConsentRequired } from "./settings-oi.js";

export function EgressConsentHost(): ReactElement | null {
  const [queue, setQueue] = useState<readonly EgressConsentRequired[]>([]);
  const [fault, setFault] = useState<
    { readonly requestId: string; readonly message: string } | undefined
  >(undefined);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef<string | undefined>(undefined);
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
    setFault(undefined);
    setBusy(false);
  }, [current?.requestId]);
  if (current === undefined) {
    return null;
  }
  return (
    <EgressConsentDialog
      key={current.requestId}
      payload={current}
      error={fault?.requestId === current.requestId ? fault.message : ""}
      busy={busy}
      onDeny={() => {
        void answer(
          current.requestId,
          false,
          inFlightRef,
          setQueue,
          setFault,
          setBusy,
        );
      }}
      onAllow={() => {
        void answer(
          current.requestId,
          true,
          inFlightRef,
          setQueue,
          setFault,
          setBusy,
        );
      }}
      onDismiss={() => {
        void answer(
          current.requestId,
          null,
          inFlightRef,
          setQueue,
          setFault,
          setBusy,
        );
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
  inFlightRef: { current: string | undefined },
  setQueue: (
    update: (
      prev: readonly EgressConsentRequired[],
    ) => readonly EgressConsentRequired[],
  ) => void,
  setFault: (
    value: { readonly requestId: string; readonly message: string } | undefined,
  ) => void,
  setBusy: (value: boolean) => void,
): Promise<void> {
  if (inFlightRef.current === requestId) {
    return;
  }
  const settings = readSettingsOi();
  if (settings === undefined) {
    setFault({ requestId, message: CONSENT_ANSWER_FAILED });
    return;
  }
  inFlightRef.current = requestId;
  setBusy(true);
  const result = await settings.answerEgressConsent({ requestId, granted });
  if (inFlightRef.current === requestId) {
    inFlightRef.current = undefined;
  }
  setBusy(false);
  if (!result.ok) {
    setFault({ requestId, message: CONSENT_ANSWER_FAILED });
    return;
  }
  setFault(undefined);
  setQueue((prev) => prev.filter((item) => item.requestId !== requestId));
  publishEgressConsentDecision(granted);
}
