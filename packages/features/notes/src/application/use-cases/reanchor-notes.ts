import type { Note, NotesReanchorRequest } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { applyReanchor } from "../../domain/anchor-match.js";
import {
  formatUtc,
  parseDocumentId,
  withAnchorStatus,
} from "../../domain/note.js";
import { notesFailure, type NotesFailure } from "../../domain/notes-failure.js";
import type { AdoptedPagesSource } from "../ports/adopted-pages.js";
import type { NotesClock } from "../ports/notes-clock.js";
import type { NotesRepository } from "../ports/notes-repository.js";

export type ReanchorNotes = (
  input: NotesReanchorRequest,
) => Result<readonly Note[], NotesFailure>;

export type ReanchorNotesDeps = Readonly<{
  repository: NotesRepository;
  pages: AdoptedPagesSource;
  clock: NotesClock;
}>;

export function createReanchorNotes(deps: ReanchorNotesDeps): ReanchorNotes {
  return (input) => reanchorNotes(deps, input);
}

function reanchorNotes(
  deps: ReanchorNotesDeps,
  input: NotesReanchorRequest,
): Result<readonly Note[], NotesFailure> {
  const documentId = parseDocumentId(input.documentId);
  const now = formatUtc(deps.clock.nowMs());
  if (documentId === undefined || now === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const listed = deps.repository.listByDocument(documentId);
  if (!listed.ok) {
    return listed;
  }
  const blocks = deps.pages.listBlocks(documentId);
  if (!blocks.ok) {
    return blocks;
  }
  const next: Note[] = [];
  for (const note of listed.value) {
    const updated = reanchorOne(note, blocks.value, now);
    if (updated === undefined) {
      return { ok: false, error: notesFailure("rejected") };
    }
    const written = deps.repository.update(updated);
    if (!written.ok) {
      return written;
    }
    next.push(updated);
  }
  return { ok: true, value: next };
}

function reanchorOne(
  note: Note,
  blocks: Parameters<typeof applyReanchor>[1],
  now: string,
): Note | undefined {
  const matched = applyReanchor(note, blocks);
  return withAnchorStatus(note, matched.anchorStatus, matched.anchor, now);
}
