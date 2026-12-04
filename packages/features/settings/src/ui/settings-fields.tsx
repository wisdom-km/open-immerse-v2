import { type ReactElement } from "react";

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
