import { useEffect, useState, type ReactElement } from "react";

import {
  SETTINGS_BASE_URL_LABEL,
  SETTINGS_EMPTY_FIELDS,
  SETTINGS_FORMAT_LABEL,
  SETTINGS_HOSTS_LABEL,
  SETTINGS_MODEL_LABEL,
  SETTINGS_SAVE_LABEL,
  SETTINGS_SECRET_LABEL,
  SETTINGS_STATUS_SET,
  SETTINGS_STATUS_UNSET,
  SETTINGS_VENDOR_LABEL,
  settingsErrorCopy,
} from "./copy.js";
import type {
  SettingsClient,
  SettingsDraft,
  SettingsResult,
  SettingsStatus,
} from "./settings-client.js";
import { HostsField, SecretField, TextField } from "./settings-fields.js";

type Fields = {
  readonly vendorId: string;
  readonly format: string;
  readonly baseUrl: string;
  readonly modelId: string;
  readonly hosts: string;
  readonly secret: string;
};

const blank: Fields = {
  vendorId: "",
  format: "",
  baseUrl: "",
  modelId: "",
  hosts: "",
  secret: "",
};

export function AiServiceForm(props: {
  readonly client: SettingsClient;
}): ReactElement {
  const [fields, setFields] = useState(blank);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let live = true;
    void props.client.readStatus().then((result) => {
      if (!live) {
        return;
      }
      applyRead(result, setStatus, setError);
    });
    return () => {
      live = false;
    };
  }, [props.client]);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(
          props.client,
          fields,
          setFields,
          setStatus,
          setError,
          setSaving,
        );
      }}
    >
      <TextField
        label={SETTINGS_VENDOR_LABEL}
        value={fields.vendorId}
        onChange={(vendorId) => {
          setFields({ ...fields, vendorId });
        }}
      />
      <TextField
        label={SETTINGS_FORMAT_LABEL}
        value={fields.format}
        onChange={(format) => {
          setFields({ ...fields, format });
        }}
      />
      <TextField
        label={SETTINGS_BASE_URL_LABEL}
        value={fields.baseUrl}
        onChange={(baseUrl) => {
          setFields({ ...fields, baseUrl });
        }}
      />
      <TextField
        label={SETTINGS_MODEL_LABEL}
        value={fields.modelId}
        onChange={(modelId) => {
          setFields({ ...fields, modelId });
        }}
      />
      <HostsField
        label={SETTINGS_HOSTS_LABEL}
        value={fields.hosts}
        onChange={(hosts) => {
          setFields({ ...fields, hosts });
        }}
      />
      <SecretField
        label={SETTINGS_SECRET_LABEL}
        value={fields.secret}
        onChange={(secret) => {
          setFields({ ...fields, secret });
        }}
      />
      <p role={error === "" ? "status" : "alert"}>
        {error === "" ? status : error}
      </p>
      <button className="oi-settings-save" type="submit" disabled={saving}>
        {SETTINGS_SAVE_LABEL}
      </button>
    </form>
  );
}

function applyRead(
  result: SettingsResult<SettingsStatus>,
  setStatus: (value: string) => void,
  setError: (value: string) => void,
): void {
  if (result.ok) {
    setError("");
    setStatus(
      result.value.state === "configured"
        ? SETTINGS_STATUS_SET
        : SETTINGS_STATUS_UNSET,
    );
    return;
  }
  setStatus("");
  setError(settingsErrorCopy(result.error.code));
}

async function submit(
  client: SettingsClient,
  fields: Fields,
  setFields: (value: Fields) => void,
  setStatus: (value: string) => void,
  setError: (value: string) => void,
  setSaving: (value: boolean) => void,
): Promise<void> {
  const draft = draftFromFields(fields);
  if (draft === undefined) {
    setError(SETTINGS_EMPTY_FIELDS);
    return;
  }
  setSaving(true);
  setError("");
  const result = await client.save(draft);
  setSaving(false);
  if (!result.ok) {
    setError(settingsErrorCopy(result.error.code));
    return;
  }
  setFields({ ...fields, secret: "" });
  setStatus(SETTINGS_STATUS_SET);
  setError("");
}

function draftFromFields(fields: Fields): SettingsDraft | undefined {
  const allowedHosts = hostLines(fields.hosts);
  if (!filled(fields, allowedHosts)) {
    return undefined;
  }
  return {
    vendorId: fields.vendorId.trim(),
    format: fields.format.trim(),
    baseUrl: fields.baseUrl.trim(),
    modelId: fields.modelId.trim(),
    allowedHosts,
    secret: fields.secret,
  };
}

function filled(fields: Fields, allowedHosts: readonly string[]): boolean {
  return (
    fields.vendorId.trim().length > 0 &&
    fields.format.trim().length > 0 &&
    fields.baseUrl.trim().length > 0 &&
    fields.modelId.trim().length > 0 &&
    fields.secret.length > 0 &&
    allowedHosts.length > 0
  );
}

function hostLines(value: string): readonly string[] {
  return value
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
