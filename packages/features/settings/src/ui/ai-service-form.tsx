import { useEffect, useState, type ReactElement } from "react";

import { AiCapabilityForm } from "./ai-capability-form.js";
import {
  SETTINGS_MULTIMODAL_LABEL,
  SETTINGS_QA_LABEL,
  SETTINGS_QA_SECTION_ID,
  SETTINGS_TERM_EXTRACTION_LABEL,
  SETTINGS_TRANSLATION_LABEL,
  settingsErrorCopy,
} from "./copy.js";
import type { SettingsClient, SettingsStatus } from "./settings-client.js";
import "./settings-ai.css";

export function AiServiceForm(props: {
  readonly client: SettingsClient;
}): ReactElement {
  const [status, setStatus] = useState<SettingsStatus | undefined>(undefined);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    void props.client.readStatus().then((result) => {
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
    });
    return () => {
      live = false;
    };
  }, [props.client, tick]);
  const refresh = (): void => {
    setTick((value) => value + 1);
  };
  return (
    <div className="oi-settings-ai">
      {error === "" ? null : <p role="alert">{error}</p>}
      <AiCapabilityForm
        capability="multimodal"
        title={SETTINGS_MULTIMODAL_LABEL}
        sectionId="settings-ai-multimodal"
        configured={configuredOf(status, "multimodal")}
        client={props.client}
        onSaved={refresh}
      />
      <AiCapabilityForm
        capability="translation"
        title={SETTINGS_TRANSLATION_LABEL}
        sectionId="settings-ai-translation"
        configured={configuredOf(status, "translation")}
        client={props.client}
        onSaved={refresh}
      />
      <AiCapabilityForm
        capability="term-extraction"
        title={SETTINGS_TERM_EXTRACTION_LABEL}
        sectionId="settings-ai-term-extraction"
        configured={configuredOf(status, "termExtraction")}
        client={props.client}
        onSaved={refresh}
      />
      <AiCapabilityForm
        capability="qa"
        title={SETTINGS_QA_LABEL}
        sectionId={SETTINGS_QA_SECTION_ID}
        configured={configuredOf(status, "qa")}
        client={props.client}
        onSaved={refresh}
      />
    </div>
  );
}

function configuredOf(
  status: SettingsStatus | undefined,
  key: keyof SettingsStatus,
): boolean | undefined {
  if (status === undefined) {
    return undefined;
  }
  return status[key] === "configured";
}
