import type { ContentAnchor } from "@oi/contracts";
import { useEffect, useRef, useState, type ReactElement } from "react";

import {
  notesEmptyHint,
  NOTES_PANEL_LABEL,
  NOTES_SAVE_FAILED,
} from "./copy.js";
import { DeleteNoteDialog } from "./delete-note-dialog.js";
import { NoteItem, type NoteItemModel } from "./note-item.js";
import { NOTES_PANEL_CSS } from "./notes-panel-css.js";
import { NotesStatus } from "./notes-status.js";

export type NotesPanelProps = Readonly<{
  notes: readonly NoteItemModel[];
  statusText: string;
  onJumpToAnchor: (anchor: ContentAnchor) => void;
  onSave: (id: string, body: string) => boolean | Promise<boolean>;
  onDelete: (id: string) => void;
}>;

type RestoreKind = "trigger" | "after-delete";

export function NotesPanel(props: NotesPanelProps): ReactElement {
  const [pendingId, setPendingId] = useState<string | undefined>(undefined);
  const [localStatus, setLocalStatus] = useState("");
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const restoreRef = useRef<RestoreKind | null>(null);
  const neighborIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (pendingId !== undefined || restoreRef.current === null) {
      return;
    }
    const kind = restoreRef.current;
    const frame = window.requestAnimationFrame(() => {
      restoreRef.current = null;
      restoreFocus({
        kind,
        trigger: triggerRef.current,
        panel: panelRef.current,
        neighborId: neighborIdRef.current,
      });
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [pendingId, props.notes]);

  function closeDialog(kind: RestoreKind): void {
    restoreRef.current = kind;
    setPendingId(undefined);
  }

  return (
    <section
      ref={panelRef}
      className="oi-notes-panel"
      aria-label={NOTES_PANEL_LABEL}
      data-notes-panel=""
      tabIndex={-1}
    >
      <style>{NOTES_PANEL_CSS}</style>
      <NotesStatus
        text={localStatus.length > 0 ? localStatus : props.statusText}
      />
      {props.notes.length === 0 ? (
        <p className="oi-notes-empty">{notesEmptyHint()}</p>
      ) : (
        <ul className="oi-notes-list">
          {props.notes.map((item) => (
            <li key={item.note.id}>
              <NoteItem
                item={item}
                onJumpToAnchor={props.onJumpToAnchor}
                onSave={async (id, body) => {
                  const saved = await props.onSave(id, body);
                  if (!saved) {
                    setLocalStatus(NOTES_SAVE_FAILED);
                    return false;
                  }
                  setLocalStatus("");
                  return true;
                }}
                onAskDelete={(id, trigger) => {
                  triggerRef.current = trigger;
                  neighborIdRef.current = neighborNoteId(props.notes, id);
                  setPendingId(id);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {pendingId === undefined ? null : (
        <DeleteNoteDialog
          onCancel={() => {
            closeDialog("trigger");
          }}
          onConfirm={() => {
            const id = pendingId;
            closeDialog("after-delete");
            props.onDelete(id);
          }}
        />
      )}
    </section>
  );
}

function neighborNoteId(
  notes: readonly NoteItemModel[],
  id: string,
): string | undefined {
  const index = notes.findIndex((item) => item.note.id === id);
  if (index < 0) {
    return undefined;
  }
  return notes[index + 1]?.note.id ?? notes[index - 1]?.note.id;
}

function restoreFocus(input: {
  readonly kind: RestoreKind;
  readonly trigger: HTMLElement | null;
  readonly panel: HTMLElement | null;
  readonly neighborId: string | undefined;
}): void {
  if (input.kind === "trigger" && input.trigger?.isConnected === true) {
    input.trigger.focus();
    return;
  }
  if (input.neighborId !== undefined) {
    const neighbor = input.panel?.querySelector<HTMLElement>(
      `[data-note-id="${input.neighborId}"]`,
    );
    if (neighbor !== null && neighbor !== undefined) {
      neighbor.focus();
      return;
    }
  }
  input.panel?.focus();
}
