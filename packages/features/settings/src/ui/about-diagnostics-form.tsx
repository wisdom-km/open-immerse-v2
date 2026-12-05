import { useEffect, useState, type ReactElement } from "react";

import {
  DIAG_CANCEL_LABEL,
  DIAG_CLEAR_BODY,
  DIAG_CLEAR_CONFIRM,
  DIAG_CLEAR_FAILED,
  DIAG_CLEAR_LABEL,
  DIAG_CLEAR_TITLE,
  DIAG_CLEARED,
  DIAG_DEBUG_BODY,
  DIAG_DEBUG_HINT,
  DIAG_DEBUG_LABEL,
  DIAG_DEBUG_OFF,
  DIAG_DEBUG_ON,
  DIAG_DEBUG_TITLE,
  DIAG_DELETE_LABEL,
  DIAG_EXCLUDED,
  DIAG_EXPORT_BUSY,
  DIAG_EXPORT_FAILED,
  DIAG_EXPORT_LABEL,
  DIAG_INCLUDED,
  DIAG_KEEP_LABEL,
  DIAG_LOCATION_LABEL,
  DIAG_REVEAL_FAILED,
  DIAG_REVEALED,
  DIAG_SECTION_LABEL,
  DIAG_STATE_FAILED,
  DIAG_SWITCH_FAILED,
  exportedCopy,
} from "./copy.js";
import type {
  DebugModeChange,
  DiagnosticsClient,
  DiagnosticsState,
} from "./settings-client.js";
import { SettingsDialog } from "./settings-dialog.js";

type DialogKind = "debug" | "clear";

export function AboutDiagnosticsForm(props: {
  readonly client: DiagnosticsClient;
}): ReactElement {
  const [state, setState] = useState<DiagnosticsState | null>(null);
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    const pending = { current: true };
    void props.client.readState().then((result) => {
      if (!pending.current) {
        return;
      }
      if (result.ok) {
        setState(result.value);
        return;
      }
      setStatus(DIAG_STATE_FAILED);
    });
    return () => {
      pending.current = false;
    };
  }, [props.client]);
  return (
    <div className="oi-settings-diagnostics">
      <h1>{DIAG_SECTION_LABEL}</h1>
      <div className="oi-settings-row">
        <button
          type="button"
          className="oi-settings-export"
          disabled={exporting || dialog !== null}
          onClick={() => {
            void exportPack(props.client, setExporting, setStatus);
          }}
        >
          {exporting ? DIAG_EXPORT_BUSY : DIAG_EXPORT_LABEL}
        </button>
      </div>
      <p>{DIAG_INCLUDED}</p>
      <p>{DIAG_EXCLUDED}</p>
      <div className="oi-settings-row">
        <span className="oi-settings-row-label" id="oi-debug-label">
          {DIAG_DEBUG_LABEL}
        </span>
        <button
          type="button"
          role="switch"
          className="oi-settings-switch"
          aria-labelledby="oi-debug-label"
          aria-checked={state?.debugEnabled === true}
          disabled={state === null || dialog !== null}
          onClick={() => {
            onToggle(state, setDialog, (change) => {
              void applyMode(
                props.client,
                change,
                setState,
                setStatus,
                setDialog,
              );
            });
          }}
        >
          {state?.debugEnabled === true ? DIAG_DEBUG_ON : DIAG_DEBUG_OFF}
        </button>
      </div>
      <p>{DIAG_DEBUG_HINT}</p>
      <div className="oi-settings-row">
        <span className="oi-settings-row-label">{DIAG_LOCATION_LABEL}</span>
        <span>{state?.logName ?? "调试日志"}</span>
      </div>
      {state === null ? null : (
        <button
          type="button"
          className="oi-settings-reveal"
          disabled={dialog !== null}
          onClick={() => {
            void reveal(props.client, setStatus);
          }}
        >
          {state.revealLabel}
        </button>
      )}
      <button
        type="button"
        className="oi-settings-danger"
        disabled={dialog !== null}
        onClick={() => {
          setDialog("clear");
        }}
      >
        {DIAG_CLEAR_LABEL}
      </button>
      <p role="status">{status}</p>
      {dialog === "debug" ? (
        <SettingsDialog
          title={DIAG_DEBUG_TITLE}
          body={DIAG_DEBUG_BODY}
          safeLabel={DIAG_KEEP_LABEL}
          dangerLabel={DIAG_DELETE_LABEL}
          onSafe={() => {
            void applyMode(
              props.client,
              { enabled: false, deleteFiles: false },
              setState,
              setStatus,
              setDialog,
            );
          }}
          onDanger={() => {
            void applyMode(
              props.client,
              { enabled: false, deleteFiles: true },
              setState,
              setStatus,
              setDialog,
            );
          }}
          onDismiss={() => {
            setDialog(null);
          }}
        />
      ) : null}
      {dialog === "clear" ? (
        <SettingsDialog
          title={DIAG_CLEAR_TITLE}
          body={DIAG_CLEAR_BODY}
          safeLabel={DIAG_CANCEL_LABEL}
          dangerLabel={DIAG_CLEAR_CONFIRM}
          onSafe={() => {
            setDialog(null);
          }}
          onDanger={() => {
            void confirmClear(props.client, setDialog, setStatus);
          }}
          onDismiss={() => {
            setDialog(null);
          }}
        />
      ) : null}
    </div>
  );
}

function onToggle(
  state: DiagnosticsState | null,
  setDialog: (kind: DialogKind) => void,
  enable: (change: DebugModeChange) => void,
): void {
  if (state === null) {
    return;
  }
  if (state.debugEnabled) {
    setDialog("debug");
    return;
  }
  enable({ enabled: true });
}

async function applyMode(
  client: DiagnosticsClient,
  change: DebugModeChange,
  setState: (
    update: (current: DiagnosticsState | null) => DiagnosticsState | null,
  ) => void,
  setStatus: (text: string) => void,
  setDialog: (kind: DialogKind | null) => void,
): Promise<void> {
  const result = await client.setDebugMode(change);
  setDialog(null);
  if (!result.ok) {
    setStatus(DIAG_SWITCH_FAILED);
    return;
  }
  setStatus("");
  setState((current) =>
    current === null
      ? current
      : { ...current, debugEnabled: result.value.debugEnabled },
  );
}

async function exportPack(
  client: DiagnosticsClient,
  setExporting: (busy: boolean) => void,
  setStatus: (text: string) => void,
): Promise<void> {
  setExporting(true);
  const result = await client.exportPack();
  setExporting(false);
  if (!result.ok) {
    setStatus(DIAG_EXPORT_FAILED);
    return;
  }
  if (!("fileName" in result.value)) {
    return;
  }
  if (!safeFileName(result.value.fileName)) {
    setStatus(DIAG_EXPORT_FAILED);
    return;
  }
  setStatus(exportedCopy(result.value.fileName));
}

function safeFileName(fileName: string): boolean {
  return (
    fileName.length > 0 && !fileName.includes("/") && !fileName.includes("\\")
  );
}

async function reveal(
  client: DiagnosticsClient,
  setStatus: (text: string) => void,
): Promise<void> {
  const result = await client.revealLogs();
  setStatus(result.ok ? DIAG_REVEALED : DIAG_REVEAL_FAILED);
}

async function confirmClear(
  client: DiagnosticsClient,
  setDialog: (kind: DialogKind | null) => void,
  setStatus: (text: string) => void,
): Promise<void> {
  setDialog(null);
  const result = await client.clearLogs();
  setStatus(result.ok ? DIAG_CLEARED : DIAG_CLEAR_FAILED);
}
