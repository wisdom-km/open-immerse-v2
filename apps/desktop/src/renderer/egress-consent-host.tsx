import { useEffect, useState, type ReactElement } from "react";

import {
  CONSENT_ANSWER_FAILED,
  EgressConsentDialog,
} from "./egress-consent-dialog.js";
import { readSettingsOi, type EgressConsentRequired } from "./settings-oi.js";

export function EgressConsentHost(): ReactElement | null {
  const [payload, setPayload] = useState<EgressConsentRequired | undefined>(
    undefined,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const settings = readSettingsOi();
    if (settings === undefined) {
      return;
    }
    if (typeof settings.onEgressConsentRequired !== "function") {
      return;
    }
    return settings.onEgressConsentRequired((next) => {
      setError("");
      setBusy(false);
      setPayload(next);
    });
  }, []);
  if (payload === undefined) {
    return null;
  }
  return (
    <EgressConsentDialog
      payload={payload}
      error={error}
      busy={busy}
      onDeny={() => {
        void answer(payload.requestId, false, setPayload, setError, setBusy);
      }}
      onAllow={() => {
        void answer(payload.requestId, true, setPayload, setError, setBusy);
      }}
      onDismiss={() => {
        void answer(payload.requestId, null, setPayload, setError, setBusy);
      }}
    />
  );
}

async function answer(
  requestId: string,
  granted: boolean | null,
  setPayload: (value: EgressConsentRequired | undefined) => void,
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
  setPayload(undefined);
}
