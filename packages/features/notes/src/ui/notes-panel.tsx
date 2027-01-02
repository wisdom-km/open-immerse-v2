import type { ContentAnchor } from "@oi/contracts";
import { useRef, useState, type ReactElement } from "react";

import { NOTES_EMPTY, NOTES_PANEL_LABEL } from "./copy.js";
import { DeleteNoteDialog } from "./delete-note-dialog.js";
import { NoteItem, type NoteItemModel } from "./note-item.js";
import { NOTES_PANEL_CSS } from "./notes-panel-css.js";
import { NotesStatus } from "./notes-status.js";

export type NotesPanelProps = Readonly<{
  notes: readonly NoteItemModel[];
  statusText: string;
  onJumpToAnchor: (anchor: ContentAnchor) => void;
  onSave: (id: string, body: string) => void;
  onDelete: (id: string) => void;
}>;

export function NotesPanel(props: NotesPanelProps): ReactElement {
  const [pendingId, setPendingId] = useState<string | undefined>(undefined);
  const triggerRef = useRef<HTMLElement | null>(null);

  function closeDialog(): void {
    setPendingId(undefined);
    triggerRef.current?.focus();
  }

  return (
    <section
      className="oi-notes-panel"
      aria-label={NOTES_PANEL_LABEL}
      data-notes-panel=""
    >
      <style>{NOTES_PANEL_CSS}</style>
      <NotesStatus text={props.statusText} />
      {props.notes.length === 0 ? (
        <p className="oi-notes-empty">{NOTES_EMPTY}</p>
      ) : (
        <ul className="oi-notes-list">
          {props.notes.map((item) => (
            <li key={item.note.id}>
              <NoteItem
                item={item}
                onJumpToAnchor={props.onJumpToAnchor}
                onSave={props.onSave}
                onAskDelete={(id, trigger) => {
                  triggerRef.current = trigger;
                  setPendingId(id);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {pendingId === undefined ? null : (
        <DeleteNoteDialog
          onCancel={closeDialog}
          onConfirm={() => {
            const id = pendingId;
            closeDialog();
            props.onDelete(id);
          }}
        />
      )}
    </section>
  );
}
