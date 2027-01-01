import type { GlossaryProvider } from "@oi/feature-translation";
import {
  resolveGlossaryConflict,
  type TermStore,
} from "@oi/feature-term-extraction";

export class GlossaryReadError extends Error {
  constructor() {
    super("glossary_unavailable");
    this.name = "GlossaryReadError";
  }
}

export function createDesktopGlossaryProvider(
  store: TermStore,
): GlossaryProvider {
  return {
    entriesFor(documentId) {
      try {
        const merged = resolveGlossaryConflict(
          store.listDocumentGlossary(documentId),
          store.listLibraryGlossary(),
        );
        return Promise.resolve(
          merged.map((entry) => ({
            source: entry.source,
            target: entry.target,
            ...(entry.note === undefined ? {} : { note: entry.note }),
          })),
        );
      } catch {
        return Promise.reject(new GlossaryReadError());
      }
    },
  };
}

export function isGlossaryReadError(error: unknown): boolean {
  return error instanceof GlossaryReadError;
}
