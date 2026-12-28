import { type ReactElement } from "react";

import {
  FORMAT_ANTHROPIC,
  FORMAT_GEMINI,
  FORMAT_OPENAI,
  SETTINGS_FORMAT_UNSET,
} from "./settings-copy.js";
import type { ChatFormat } from "./settings-oi.js";

export function TextField(props: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}): ReactElement {
  return (
    <SettingsRow label={props.label}>
      <input
        className="oi-settings-field"
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
    </SettingsRow>
  );
}

export function FormatField(props: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}): ReactElement {
  return (
    <SettingsRow label={props.label}>
      <select
        className="oi-settings-field"
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      >
        <option value="">{SETTINGS_FORMAT_UNSET}</option>
        <option value={FORMAT_OPENAI}>{FORMAT_OPENAI}</option>
        <option value={FORMAT_ANTHROPIC}>{FORMAT_ANTHROPIC}</option>
        <option value={FORMAT_GEMINI}>{FORMAT_GEMINI}</option>
      </select>
    </SettingsRow>
  );
}

export function HostsField(props: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}): ReactElement {
  return (
    <SettingsRow label={props.label} hosts>
      <textarea
        className="oi-settings-field"
        rows={3}
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
    </SettingsRow>
  );
}

export function SecretField(props: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}): ReactElement {
  return (
    <SettingsRow label={props.label}>
      <input
        className="oi-settings-field"
        type="password"
        autoComplete="off"
        spellCheck={false}
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
    </SettingsRow>
  );
}

export function isChatFormat(value: string): value is ChatFormat {
  return (
    value === FORMAT_OPENAI ||
    value === FORMAT_ANTHROPIC ||
    value === FORMAT_GEMINI
  );
}

function SettingsRow(props: {
  readonly label: string;
  readonly hosts?: boolean;
  readonly children: ReactElement;
}): ReactElement {
  return (
    <label
      className={
        props.hosts === true
          ? "oi-settings-row oi-settings-row-hosts"
          : "oi-settings-row"
      }
    >
      <span className="oi-settings-row-label">{props.label}</span>
      {props.children}
    </label>
  );
}
