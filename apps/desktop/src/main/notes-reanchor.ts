import type { PageAdopter } from "./ingest-local-types.js";
import type { NotesHost } from "./notes-wiring.js";

export function bindNotesReanchor(
  adopter: PageAdopter,
  notes: NotesHost,
): void {
  const adoptRecognition = adopter.adoptRecognition.bind(adopter);
  const adoptTextLayer = adopter.adoptTextLayer.bind(adopter);
  adopter.adoptRecognition = (input) => {
    const result = adoptRecognition(input);
    if (result.ok) {
      notes.reanchor(input.documentId);
    }
    return result;
  };
  adopter.adoptTextLayer = (input) => {
    const result = adoptTextLayer(input);
    if (result.ok) {
      notes.reanchor(input.documentId);
    }
    return result;
  };
}
