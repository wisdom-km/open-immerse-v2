import type { DiagnosticsClient } from "@oi/feature-settings/ui";
import { useEffect, useState, type ReactElement } from "react";

import { AboutDiagnosticsForm } from "../../../../packages/features/settings/src/ui/about-diagnostics-form.js";
import { AiServiceForm } from "./ai-service-form.js";
import { PrivacyPage } from "./privacy-page.js";
import {
  SETTINGS_ABOUT_LABEL,
  SETTINGS_BACK_LABEL,
  SETTINGS_NAV_LABEL,
  SETTINGS_PRIVACY_LABEL,
} from "./settings-copy.js";
import { modalDialogOpen } from "./modal-dialog.js";
import type {
  AiSettingsClient,
  EgressSettingsClient,
} from "./settings-client.js";

type SettingsGroup = "service" | "privacy" | "about";

export function SettingsScreen(props: {
  readonly ai: AiSettingsClient;
  readonly egress: EgressSettingsClient;
  readonly diagnostics: DiagnosticsClient;
  readonly onAiSaved?: (() => void) | undefined;
  readonly focusQa?: boolean | undefined;
  readonly onClose: () => void;
}): ReactElement {
  const [group, setGroup] = useState<SettingsGroup>("service");
  useEffect(() => {
    if (props.focusQa !== true) {
      return;
    }
    setGroup("service");
    const frame = window.requestAnimationFrame(() => {
      const section = document.getElementById("settings-ai-qa");
      section?.scrollIntoView({ block: "center" });
      const field = section?.querySelector("input, textarea, select, button");
      if (field instanceof HTMLElement) {
        field.focus();
      }
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [props.focusQa]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) {
        return;
      }
      if (event.isComposing || modalDialogOpen()) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      props.onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
    };
  }, [props.onClose]);
  return (
    <section className="oi-settings" aria-label="设置">
      <div className="oi-settings-side">
        <button type="button" onClick={props.onClose}>
          {SETTINGS_BACK_LABEL}
        </button>
        <nav className="oi-settings-nav" aria-label="设置">
          <NavButton
            current={group === "service"}
            label={SETTINGS_NAV_LABEL}
            onClick={() => {
              setGroup("service");
            }}
          />
          <NavButton
            current={group === "privacy"}
            label={SETTINGS_PRIVACY_LABEL}
            onClick={() => {
              setGroup("privacy");
            }}
          />
          <NavButton
            current={group === "about"}
            label={SETTINGS_ABOUT_LABEL}
            onClick={() => {
              setGroup("about");
            }}
          />
        </nav>
      </div>
      <div className="oi-settings-main">
        {group === "service" ? (
          <>
            <h1>{SETTINGS_NAV_LABEL}</h1>
            <AiServiceForm client={props.ai} onSaved={props.onAiSaved} />
          </>
        ) : null}
        {group === "privacy" ? (
          <>
            <h1>{SETTINGS_PRIVACY_LABEL}</h1>
            <PrivacyPage client={props.egress} />
          </>
        ) : null}
        {group === "about" ? (
          <AboutDiagnosticsForm client={props.diagnostics} />
        ) : null}
      </div>
    </section>
  );
}

function NavButton(props: {
  readonly current: boolean;
  readonly label: string;
  readonly onClick: () => void;
}): ReactElement {
  return (
    <button
      type="button"
      aria-current={props.current ? "page" : undefined}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}
