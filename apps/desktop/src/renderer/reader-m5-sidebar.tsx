import { NotesPanel } from "@oi/feature-notes/ui";
import type { NoteItemModel } from "@oi/feature-notes/ui";
import { AskPanel } from "@oi/feature-qa/ui";
import type { AskPanelProps, QaClient } from "@oi/feature-qa/ui";
import { TermsSidebar } from "@oi/feature-term-extraction/ui";
import type { TermsClient } from "@oi/feature-term-extraction/ui";
import { useCallback, useEffect, useState, type ReactElement } from "react";

import {
  createDesktopNote,
  deleteDesktopNote,
  listDesktopNotes,
  revisionIdForSelection,
  saveDesktopNote,
} from "./notes-client.js";

export function ReaderNotesPane(props: {
  readonly documentId: string;
  readonly epoch: number;
  readonly onJumpToAnchor: NoteItemModel["note"] extends {
    readonly anchor: infer Anchor;
  }
    ? (anchor: Anchor) => void
    : never;
}): ReactElement {
  const [notes, setNotes] = useState<readonly NoteItemModel[]>([]);
  const [statusText, setStatusText] = useState("");
  const reload = useCallback(async () => {
    setNotes(await listDesktopNotes(props.documentId));
  }, [props.documentId]);
  useEffect(() => {
    void reload();
  }, [props.epoch, reload]);
  return (
    <NotesPanel
      notes={notes}
      statusText={statusText}
      onJumpToAnchor={props.onJumpToAnchor}
      onSave={async (id, body) => {
        const saved = await saveDesktopNote(id, body);
        if (!saved) {
          setStatusText("保存失败");
          return false;
        }
        setStatusText("");
        await reload();
        return true;
      }}
      onDelete={(id) => {
        void deleteDesktopNote(id).then((deleted) => {
          if (deleted) {
            void reload();
          }
        });
      }}
    />
  );
}

export function ReaderQaPane(props: {
  readonly documentId: string;
  readonly client: QaClient;
  readonly context: AskPanelProps["context"];
  readonly onJumpToCitation: AskPanelProps["onJumpToCitation"];
  readonly onOpenSettings: () => void;
}): ReactElement {
  return (
    <AskPanel
      client={props.client}
      documentId={props.documentId}
      context={props.context}
      onJumpToCitation={props.onJumpToCitation}
      onOpenSettings={props.onOpenSettings}
    />
  );
}

export function ReaderTermsPane(props: {
  readonly documentId: string;
  readonly epoch: number;
  readonly client: TermsClient;
  readonly cancelError: string | undefined;
  readonly onJumpToPage: (page: number) => void;
  readonly onOpenAiSettings: () => void;
  readonly onClose: () => void;
  readonly onCancelExtraction: (jobId: string) => Promise<void>;
}): ReactElement {
  return (
    <>
      {props.cancelError === undefined ? null : (
        <p role="status">{props.cancelError}</p>
      )}
      <TermsSidebar
        key={`${props.documentId}:${String(props.epoch)}`}
        client={props.client}
        documentId={props.documentId}
        onJumpToPage={props.onJumpToPage}
        onOpenAiSettings={props.onOpenAiSettings}
        onClose={props.onClose}
        onCancelExtraction={props.onCancelExtraction}
      />
    </>
  );
}

export async function writeNoteFromSelection(input: {
  readonly documentId: string;
  readonly text: string;
  readonly page?: number;
  readonly sourceBlockId?: string;
}): Promise<boolean> {
  const revisionId = await revisionIdForSelection({
    documentId: input.documentId,
    ...(input.sourceBlockId === undefined
      ? {}
      : { sourceBlockId: input.sourceBlockId }),
  });
  const page = input.page ?? 1;
  return createDesktopNote({
    documentId: input.documentId,
    quote: input.text,
    anchor: {
      documentId: input.documentId,
      revisionId,
      page,
      blockId: input.sourceBlockId ?? null,
      quote: { exact: input.text },
      bbox: null,
      sourceTextHash: null,
    },
  });
}
