import { useEffect, useState, type ReactElement } from "react";

import { AboutDiagnosticsForm } from "./about-diagnostics-form.js";
import { AiServiceForm } from "./ai-service-form.js";
import {
  SETTINGS_ABOUT_LABEL,
  SETTINGS_BACK_LABEL,
  SETTINGS_NAV_LABEL,
} from "./copy.js";
import type { DiagnosticsClient, SettingsClient } from "./settings-client.js";

type SettingsGroup = "service" | "about";

export function SettingsScreen(props: {
  readonly client: SettingsClient;
  readonly diagnostics: DiagnosticsClient;
  readonly onClose: () => void;
}): ReactElement {
  const [group, setGroup] = useState<SettingsGroup>("service");
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) {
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
          <button
            type="button"
            aria-current={group === "service" ? "page" : undefined}
            onClick={() => {
              setGroup("service");
            }}
          >
            {SETTINGS_NAV_LABEL}
          </button>
          <button
            type="button"
            aria-current={group === "about" ? "page" : undefined}
            onClick={() => {
              setGroup("about");
            }}
          >
            {SETTINGS_ABOUT_LABEL}
          </button>
        </nav>
      </div>
      <div className="oi-settings-main">
        {group === "service" ? (
          <>
            <h1>{SETTINGS_NAV_LABEL}</h1>
            <AiServiceForm client={props.client} />
          </>
        ) : (
          <AboutDiagnosticsForm client={props.diagnostics} />
        )}
      </div>
    </section>
  );
}
