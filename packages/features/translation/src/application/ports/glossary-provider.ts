import type { GlossaryEntry } from "../../domain/glossary.js";

export type GlossaryProvider = {
  entriesFor(documentId: string): Promise<readonly GlossaryEntry[]>;
};
