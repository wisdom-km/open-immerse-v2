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
  try {
    return deps.repository.runAtomically(() =>
      writeReanchors(deps.repository, listed.value, blocks.value, now),
    );
  } catch {
    return { ok: false, error: notesFailure("rejected") };
  }
}

function writeReanchors(
  repository: NotesRepository,
  notes: readonly Note[],
  blocks: Parameters<typeof applyReanchor>[1],
  now: string,
): Result<readonly Note[], NotesFailure> {
  const next: Note[] = [];
  for (const note of notes) {
    const updated = reanchorOne(note, blocks, now);
    if (updated === undefined) {
      throw new Error("reanchor-rejected");
    }
    const written = repository.update(updated);
    if (!written.ok) {
      throw new Error("reanchor-write");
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
