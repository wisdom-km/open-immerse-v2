import { useEffect, useState, type ReactElement } from "react";

import { ConfirmDialog } from "./confirm-dialog.js";
import { EgressDestinationList } from "./egress-destination-list.js";
import {
  EGRESS_DEST_GROUP_LABEL,
  EGRESS_GROUP_LABEL,
  EGRESS_NOT_GRANTED,
  EGRESS_PROMPT_CLOSE_BODY,
  EGRESS_PROMPT_CLOSE_TITLE,
  EGRESS_PROMPT_DISABLE,
  EGRESS_PROMPT_FAILED,
  EGRESS_PROMPT_HINT,
  EGRESS_PROMPT_KEEP,
  EGRESS_PROMPT_LABEL,
  EGRESS_PROMPT_LOADING,
  EGRESS_PROMPT_OFF,
  EGRESS_PROMPT_ON,
  EGRESS_PROMPT_UNKNOWN,
  EGRESS_READ_FAILED,
  EGRESS_WITHDRAW_CANCEL,
  EGRESS_WITHDRAW_FAILED,
  EGRESS_WITHDRAW_LABEL,
  EGRESS_WITHDRAWN,
  withdrawBody,
  withdrawTitle,
} from "./settings-copy.js";
import { focusPrivacyNav, restoreFocus } from "./focus-restore.js";
import type { EgressSettingsClient } from "./settings-client.js";
import type { EgressDestination } from "./settings-oi.js";

export function PrivacyPage(props: {
  readonly client: EgressSettingsClient;
}): ReactElement {
  const [enabled, setEnabled] = useState<boolean | undefined>(undefined);
  const [promptFailed, setPromptFailed] = useState(false);
  const [destinations, setDestinations] = useState<
    readonly EgressDestination[] | undefined
  >(undefined);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);
  const [withdrawing, setWithdrawing] = useState<EgressDestination | undefined>(
    undefined,
  );
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    void loadPrivacy(props.client).then((loaded) => {
      if (!live) {
        return;
      }
      setEnabled(loaded.enabled);
      setPromptFailed(loaded.promptFailed);
      setDestinations(loaded.destinations);
      setError(loaded.error);
    });
    return () => {
      live = false;
    };
  }, [props.client, tick]);
  return (
    <div className="oi-settings-privacy">
      <h2>{EGRESS_GROUP_LABEL}</h2>
      <div className="oi-settings-row">
        <span className="oi-settings-row-label" id="oi-egress-prompt-label">
          {EGRESS_PROMPT_LABEL}
        </span>
        <button
          type="button"
          role="switch"
          className="oi-settings-switch"
          aria-labelledby="oi-egress-prompt-label"
          aria-checked={promptChecked(enabled)}
          disabled={
            enabled === undefined || confirmClose || withdrawing !== undefined
          }
          onClick={() => {
            onTogglePrompt(enabled, setConfirmClose, () => {
              void writePrompt(props.client, true, setEnabled, setError, () => {
                setTick((value) => value + 1);
              });
            });
          }}
        >
          {promptSwitchCopy(enabled, promptFailed)}
        </button>
      </div>
      <p>{EGRESS_PROMPT_HINT}</p>
      <h2>{EGRESS_DEST_GROUP_LABEL}</h2>
      <EgressDestinationList
        destinations={destinations}
        promptEnabled={enabled}
        onWithdraw={(destination) => {
          setStatus("");
          setWithdrawing(destination);
        }}
      />
      <p role={error === "" ? "status" : "alert"}>
        {error === "" ? status : error}
      </p>
      {confirmClose ? (
        <ConfirmDialog
          title={EGRESS_PROMPT_CLOSE_TITLE}
          body={EGRESS_PROMPT_CLOSE_BODY}
          safeLabel={EGRESS_PROMPT_KEEP}
          dangerLabel={EGRESS_PROMPT_DISABLE}
          onSafe={() => {
            setConfirmClose(false);
          }}
          onDanger={() => {
            setConfirmClose(false);
            void writePrompt(props.client, false, setEnabled, setError, () => {
              setTick((value) => value + 1);
            });
          }}
          onDismiss={() => {
            setConfirmClose(false);
          }}
        />
      ) : null}
      {withdrawing === undefined ? null : (
        <ConfirmDialog
          title={withdrawTitle(withdrawing.providerName)}
          body={withdrawBody(
            withdrawing.providerName,
            withdrawing.capabilities.map((item) => item.name),
          )}
          safeLabel={EGRESS_WITHDRAW_CANCEL}
          dangerLabel={EGRESS_WITHDRAW_LABEL}
          onSafe={() => {
            setWithdrawing(undefined);
          }}
          onDanger={() => {
            const vendorId = withdrawing.vendorId;
            setWithdrawing(undefined);
            void confirmWithdraw(
              props.client,
              vendorId,
              setStatus,
              setError,
              setDestinations,
              () => {
                setTick((value) => value + 1);
              },
            );
          }}
          onDismiss={() => {
            setWithdrawing(undefined);
          }}
        />
      )}
    </div>
  );
}

function promptChecked(enabled: boolean | undefined): boolean | "mixed" {
  if (enabled === undefined) {
    return "mixed";
  }
  return enabled;
}

function promptSwitchCopy(
  enabled: boolean | undefined,
  promptFailed: boolean,
): string {
  if (enabled === true) {
    return EGRESS_PROMPT_ON;
  }
  if (enabled === false) {
    return EGRESS_PROMPT_OFF;
  }
  if (promptFailed) {
    return EGRESS_PROMPT_UNKNOWN;
  }
  return EGRESS_PROMPT_LOADING;
}

function onTogglePrompt(
  enabled: boolean | undefined,
  setConfirmClose: (value: boolean) => void,
  enable: () => void,
): void {
  if (enabled === undefined) {
    return;
  }
  if (enabled) {
    setConfirmClose(true);
    return;
  }
  enable();
}

async function loadPrivacy(client: EgressSettingsClient): Promise<{
  readonly enabled: boolean | undefined;
  readonly promptFailed: boolean;
  readonly destinations: readonly EgressDestination[] | undefined;
  readonly error: string;
}> {
  const prompt = await client.readPromptEnabled();
  const listed = await client.listDestinations();
  if (!prompt.ok || !listed.ok) {
    return {
      enabled: prompt.ok ? prompt.value.enabled : undefined,
      promptFailed: !prompt.ok,
      destinations: listed.ok ? listed.value : undefined,
      error: EGRESS_READ_FAILED,
    };
  }
  return {
    enabled: prompt.value.enabled,
    promptFailed: false,
    destinations: listed.value,
    error: "",
  };
}

async function writePrompt(
  client: EgressSettingsClient,
  enabled: boolean,
  setEnabled: (value: boolean | undefined) => void,
  setError: (value: string) => void,
  refresh: () => void,
): Promise<void> {
  const result = await client.setPromptEnabled(enabled);
  if (!result.ok) {
    setError(EGRESS_PROMPT_FAILED);
    return;
  }
  setError("");
  setEnabled(result.value.enabled);
  refresh();
}

async function confirmWithdraw(
  client: EgressSettingsClient,
  vendorId: string,
  setStatus: (value: string) => void,
  setError: (value: string) => void,
  setDestinations: (value: readonly EgressDestination[] | undefined) => void,
  refresh: () => void,
): Promise<void> {
  const result = await client.withdraw(vendorId);
  if (!result.ok) {
    setStatus("");
    setError(
      result.error.code === "consent_not_granted"
        ? EGRESS_NOT_GRANTED
        : EGRESS_WITHDRAW_FAILED,
    );
    await reloadDestinations(client, setDestinations);
    return;
  }
  setError("");
  setStatus(EGRESS_WITHDRAWN);
  refresh();
  queueMicrotask(() => {
    restoreFocus(null, [focusPrivacyNav]);
  });
}

async function reloadDestinations(
  client: EgressSettingsClient,
  setDestinations: (value: readonly EgressDestination[] | undefined) => void,
): Promise<void> {
  const listed = await client.listDestinations();
  if (listed.ok) {
    setDestinations(listed.value);
  }
}
