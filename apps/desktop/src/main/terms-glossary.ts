import type { GlossaryProvider } from "@oi/feature-translation";
import type { TermStore } from "@oi/feature-term-extraction";

type GlossaryEntry = {
  readonly source: string;
  readonly target: string;
  readonly note?: string;
};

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
        const merged = mergeGlossary(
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

/** 文献库级覆盖论文级。与 term-extraction 的 resolveGlossaryConflict 同一规则。 */
function mergeGlossary(
  documentEntries: readonly GlossaryEntry[],
  libraryEntries: readonly GlossaryEntry[],
): GlossaryEntry[] {
  const byKey = new Map<string, GlossaryEntry>();
  for (const entry of documentEntries) {
    byKey.set(termKey(entry.source), entry);
  }
  for (const entry of libraryEntries) {
    byKey.set(termKey(entry.source), entry);
  }
  return [...byKey.values()].sort((left, right) =>
    left.source.localeCompare(right.source),
  );
}

function termKey(surface: string): string {
  return surface.trim().replace(/\s+/g, " ").toLowerCase();
}
