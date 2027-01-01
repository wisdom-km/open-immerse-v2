import { useEffect, useState, type ReactElement } from "react";

import { AiCapabilityForm } from "./ai-capability-form.js";
import {
  SETTINGS_MULTIMODAL_LABEL,
  SETTINGS_TERM_EXTRACTION_LABEL,
  SETTINGS_TRANSLATION_LABEL,
  settingsErrorCopy,
} from "./settings-copy.js";
import type { AiSettingsClient } from "./settings-client.js";
import type { AiServiceStatus } from "./settings-oi.js";

export function AiServiceForm(props: {
  readonly client: AiSettingsClient;
  readonly onSaved?: (() => void) | undefined;
}): ReactElement {
  const [status, setStatus] = useState<AiServiceStatus | undefined>(undefined);
  const [termConfigured, setTermConfigured] = useState<boolean | undefined>(
    undefined,
  );
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    void Promise.all([
      props.client.readStatus(),
      props.client.readTermExtractionConfigured(),
    ]).then(([result, term]) => {
      if (!live) {
        return;
      }
      if (result.ok) {
        setError("");
        setStatus(result.value);
      } else {
        setStatus(undefined);
        setError(settingsErrorCopy(result.error.code));
      }
      setTermConfigured(term.ok ? term.value : undefined);
    });
    return () => {
      live = false;
    };
  }, [props.client, tick]);
  return (
    <div className="oi-settings-ai">
      {error === "" ? null : <p role="alert">{error}</p>}
      <AiCapabilityForm
        capability="multimodal"
        title={SETTINGS_MULTIMODAL_LABEL}
        configured={
          status === undefined ? undefined : status.multimodal === "configured"
        }
        client={props.client}
        onSaved={() => {
          setTick((value) => value + 1);
          props.onSaved?.();
        }}
      />
      <AiCapabilityForm
        capability="translation"
        title={SETTINGS_TRANSLATION_LABEL}
        configured={
          status === undefined ? undefined : status.translation === "configured"
        }
        client={props.client}
        onSaved={() => {
          setTick((value) => value + 1);
          props.onSaved?.();
        }}
      />
      <AiCapabilityForm
        capability="term-extraction"
        title={SETTINGS_TERM_EXTRACTION_LABEL}
        configured={termConfigured}
        client={props.client}
        onSaved={() => {
          setTick((value) => value + 1);
          props.onSaved?.();
        }}
      />
    </div>
  );
}
