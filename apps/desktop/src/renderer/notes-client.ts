import { renderMarkdown } from "@oi/feature-markdown";
import type { NoteItemModel } from "@oi/feature-notes/ui";

type NotesApi = Window["oi"]["notes"];
type ListedNote = Extract<
  Awaited<ReturnType<NotesApi["list"]>>,
  { ok: true }
>["value"][number];

type CommandResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: string } };

export async function listDesktopNotes(
  documentId: string,
): Promise<readonly NoteItemModel[]> {
  const notes = readNotesOi();
  if (notes === undefined) {
    return [];
  }
  const listed = await notes.list({ documentId });
  if (!listed.ok) {
    return [];
  }
  return listed.value.map(noteItem);
}

export async function createDesktopNote(input: {
  readonly documentId: string;
  readonly anchor: Parameters<NotesApi["create"]>[0]["anchor"];
  readonly quote: string;
}): Promise<boolean> {
  const notes = readNotesOi();
  if (notes === undefined) {
    return false;
  }
  try {
    const created = await notes.create({
      documentId: input.documentId,
      anchor: input.anchor,
      quote: input.quote,
      body: "",
      tags: [],
    });
    return created.ok;
  } catch {
    return false;
  }
}

export async function saveDesktopNote(
  id: string,
  body: string,
): Promise<boolean> {
  const notes = readNotesOi();
  if (notes === undefined) {
    return false;
  }
  try {
    const updated = await notes.update({ id, body });
    return updated.ok;
  } catch {
    return false;
  }
}

export async function deleteDesktopNote(id: string): Promise<boolean> {
  const notes = readNotesOi();
  if (notes === undefined) {
    return false;
  }
  try {
    const deleted = await notes.delete({ id });
    return deleted.ok;
  } catch {
    return false;
  }
}

export async function revisionIdForSelection(input: {
  readonly documentId: string;
  readonly sourceBlockId?: string;
}): Promise<string> {
  const translation = readTranslationOi();
  if (translation === undefined) {
    return "text-layer";
  }
  const blocks = await translation.getBlocks({ documentId: input.documentId });
  if (!blocks.ok) {
    return "text-layer";
  }
  const match = blocks.value.find(
    (block) =>
      input.sourceBlockId !== undefined &&
      block.latest.sourceBlockId === input.sourceBlockId,
  );
  return (
    match?.latest.revisionId ??
    blocks.value[0]?.latest.revisionId ??
    "text-layer"
  );
}

function noteItem(note: ListedNote): NoteItemModel {
  return {
    note: note as NoteItemModel["note"],
    bodyDoc: renderMarkdown(note.body, "note"),
  };
}

function readNotesOi(): NotesApi | undefined {
  const host = window as unknown as { oi?: { readonly notes?: NotesApi } };
  return host.oi?.notes;
}

function readTranslationOi():
  | {
      getBlocks(input: { readonly documentId: string }): Promise<
        CommandResult<
          readonly {
            readonly latest: {
              readonly sourceBlockId: string;
              readonly revisionId: string;
            };
          }[]
        >
      >;
    }
  | undefined {
  const host = window as unknown as {
    oi?: {
      readonly translation?: {
        getBlocks(input: { readonly documentId: string }): Promise<
          CommandResult<
            readonly {
              readonly latest: {
                readonly sourceBlockId: string;
                readonly revisionId: string;
              };
            }[]
          >
        >;
      };
    };
  };
  return host.oi?.translation;
}
