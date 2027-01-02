import { useState, type ReactElement } from "react";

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
  settingsSaveErrorCopy,
} from "./settings-copy.js";
import type { AiSettingsClient } from "./settings-client.js";
import {
  FormatField,
  HostsField,
  SecretField,
  TextField,
  isChatFormat,
} from "./settings-fields.js";
import type { AiServiceCapability, AiServiceDraft } from "./settings-oi.js";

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

export function AiCapabilityForm(props: {
  readonly capability: AiServiceCapability;
  readonly title: string;
  readonly sectionId: string;
  readonly configured: boolean | undefined;
  readonly client: AiSettingsClient;
  readonly onSaved: () => void;
}): ReactElement {
  const [fields, setFields] = useState(blank);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const status =
    props.configured === undefined
      ? ""
      : props.configured
        ? SETTINGS_STATUS_SET
        : SETTINGS_STATUS_UNSET;
  return (
    <form
      id={props.sectionId}
      aria-label={props.title}
      data-capability={props.capability}
      onSubmit={(event) => {
        event.preventDefault();
        void submit(props, fields, setFields, setError, setSaving);
      }}
    >
      <h2>{props.title}</h2>
      <TextField
        label={SETTINGS_VENDOR_LABEL}
        value={fields.vendorId}
        onChange={(vendorId) => {
          setFields({ ...fields, vendorId });
        }}
      />
      <FormatField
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

async function submit(
  props: {
    readonly capability: AiServiceCapability;
    readonly client: AiSettingsClient;
    readonly onSaved: () => void;
  },
  fields: Fields,
  setFields: (value: Fields) => void,
  setError: (value: string) => void,
  setSaving: (value: boolean) => void,
): Promise<void> {
  const draft = draftFromFields(props.capability, fields);
  if (draft === undefined) {
    setError(SETTINGS_EMPTY_FIELDS);
    return;
  }
  setSaving(true);
  setError("");
  const result = await props.client.save(draft);
  setSaving(false);
  if (!result.ok) {
    setError(settingsSaveErrorCopy(result.error.code));
    return;
  }
  setFields({ ...fields, secret: "" });
  props.onSaved();
}

function draftFromFields(
  capability: AiServiceCapability,
  fields: Fields,
): AiServiceDraft | undefined {
  const allowedHosts = hostLines(fields.hosts);
  if (!filled(fields, allowedHosts) || !isChatFormat(fields.format)) {
    return undefined;
  }
  return {
    capability,
    vendorId: fields.vendorId.trim(),
    format: fields.format,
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
