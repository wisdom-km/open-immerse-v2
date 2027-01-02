import type { NotesExportMarkdownRequest } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { exportNotesMarkdown } from "../../domain/markdown-export.js";
import { parseDocumentId } from "../../domain/note.js";
import { notesFailure, type NotesFailure } from "../../domain/notes-failure.js";
import type { NotesRepository } from "../ports/notes-repository.js";

export type ExportMarkdown = (
  input: NotesExportMarkdownRequest,
) => Result<{ readonly markdown: string }, NotesFailure>;

export function createExportMarkdown(
  repository: NotesRepository,
): ExportMarkdown {
  return (input) => exportMarkdown(repository, input);
}

function exportMarkdown(
  repository: NotesRepository,
  input: NotesExportMarkdownRequest,
): Result<{ readonly markdown: string }, NotesFailure> {
  const documentId = parseDocumentId(input.documentId);
  if (documentId === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const listed = repository.listByDocument(documentId);
  if (!listed.ok) {
    return listed;
  }
  return {
    ok: true,
    value: { markdown: exportNotesMarkdown(documentId, listed.value) },
  };
}
