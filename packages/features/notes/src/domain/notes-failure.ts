export type NotesCode = "not_found" | "rejected";

export type NotesFailure = Readonly<{
  code: NotesCode;
}>;

export function notesFailure(code: NotesCode): NotesFailure {
  return { code };
}
