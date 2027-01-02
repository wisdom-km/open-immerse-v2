import type { ContentAnchor, MdDocument, Note } from "@oi/contracts";
import { MarkdownView } from "@oi/ui-kit";
import { useState, type ReactElement } from "react";

import {
  NOTES_BODY_LABEL,
  NOTES_DELETE,
  NOTES_EDIT,
  NOTES_JUMP,
  NOTES_QUOTE_LABEL,
  NOTES_REANCHOR,
  NOTES_SAVE,
} from "./copy.js";

export type NoteItemModel = Readonly<{
  note: Note;
  bodyDoc: MdDocument;
}>;

export function NoteItem(props: {
  readonly item: NoteItemModel;
  readonly onJumpToAnchor: (anchor: ContentAnchor) => void;
  readonly onSave: (id: string, body: string) => boolean | Promise<boolean>;
  readonly onAskDelete: (id: string, trigger: HTMLElement) => void;
}): ReactElement {
  const note = props.item.note;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);
  return (
    <article
      className="oi-notes-item"
      aria-labelledby={`oi-note-${note.id}`}
      data-note-id={note.id}
      tabIndex={-1}
    >
      <h3 id={`oi-note-${note.id}`}>原文第 {String(note.anchor.page)} 页</h3>
      {note.anchorStatus === "needs_reanchor" ? (
        <p className="oi-notes-reanchor">{NOTES_REANCHOR}</p>
      ) : null}
      <p className="oi-notes-quote">
        <span>{NOTES_QUOTE_LABEL}：</span>
        {note.quote}
      </p>
      <button
        className="oi-notes-jump"
        type="button"
        onClick={() => {
          props.onJumpToAnchor(note.anchor);
        }}
      >
        {NOTES_JUMP} · 第 {String(note.anchor.page)} 页
      </button>
      {editing ? (
        <label>
          {NOTES_BODY_LABEL}
          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
        </label>
      ) : (
        <MarkdownView value={props.item.bodyDoc} />
      )}
      <div className="oi-notes-actions">
        {editing ? (
          <button
            type="button"
            onClick={() => {
              void Promise.resolve(props.onSave(note.id, draft)).then(
                (saved) => {
                  if (saved) {
                    setEditing(false);
                  }
                },
              );
            }}
          >
            {NOTES_SAVE}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(note.body);
              setEditing(true);
            }}
          >
            {NOTES_EDIT}
          </button>
        )}
        <button
          type="button"
          onClick={(event) => {
            props.onAskDelete(note.id, event.currentTarget);
          }}
        >
          {NOTES_DELETE}
        </button>
      </div>
    </article>
  );
}
