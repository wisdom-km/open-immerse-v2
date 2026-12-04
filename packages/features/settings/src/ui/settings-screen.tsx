import { useEffect, type ReactElement } from "react";

import { AiServiceForm } from "./ai-service-form.js";
import { SETTINGS_BACK_LABEL, SETTINGS_NAV_LABEL } from "./copy.js";
import type { SettingsClient } from "./settings-client.js";

export function SettingsScreen(props: {
  readonly client: SettingsClient;
  readonly onClose: () => void;
}): ReactElement {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      props.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [props.onClose]);
  return (
    <section className="oi-settings" aria-label="设置">
      <div className="oi-settings-side">
        <button type="button" onClick={props.onClose}>
          {SETTINGS_BACK_LABEL}
        </button>
        <nav className="oi-settings-nav" aria-label="设置">
          <button type="button" aria-current="page">
            {SETTINGS_NAV_LABEL}
          </button>
        </nav>
      </div>
      <div className="oi-settings-main">
        <h1>{SETTINGS_NAV_LABEL}</h1>
        <AiServiceForm client={props.client} />
      </div>
    </section>
  );
}
