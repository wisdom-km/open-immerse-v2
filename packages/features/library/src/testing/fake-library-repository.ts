import type { Result } from "@oi/kernel";

import { parseLibraryEntryId } from "../domain/document-identity.js";
import {
  libraryFailure,
  type LibraryFailure,
} from "../domain/library-failure.js";
import {
  parseFileName,
  parseProgressPage,
  parseTimestamp,
  parseTitle,
  type LibraryRecord,
} from "../domain/library-record.js";
import type { BibliographicFields } from "../domain/bibliographic-record.js";
import type {
  LibraryBibliographicRead,
  LibraryProgressPageUpdate,
  LibraryProgressUpdate,
  LibraryRepository,
  LibrarySourceUpdate,
} from "../application/ports/library-repository.js";

export type FakeLibrarySeed = {
  readonly id: string;
  readonly fileName: string;
  readonly title: string;
  readonly originalPath: string;
  readonly addedAt: string;
  readonly openedAt: string | null;
  readonly progressPage: number | null;
};

export type FakeBibliographicSeed = {
  readonly authors?: unknown;
  readonly year?: unknown;
  readonly doi?: unknown;
  readonly arxivId?: unknown;
  readonly arxivVersion?: unknown;
};

export type FakeLibraryRepository = LibraryRepository &
  LibraryProgressPageUpdate &
  LibraryBibliographicRead & {
    readonly records: () => readonly LibraryRecord[];
    readonly writeBibliographic: (
      id: string,
      fields: FakeBibliographicSeed,
    ) => void;
  };

export function createFakeLibraryRepository(options?: {
  readonly failInsert?: boolean;
}): FakeLibraryRepository {
  const rows: LibraryRecord[] = [];
  const bibliographic = new Map<string, FakeBibliographicSeed>();
  const failInsert = options?.failInsert ?? false;
  return {
    records() {
      return rows.map((row) => ({ ...row }));
    },
    findById(id) {
      return found(rows, id);
    },
    insert(record) {
      return insertRow(rows, record, failInsert);
    },
    list() {
      return { ok: true, value: rows.map((row) => ({ ...row })) };
    },
    updateSource(id, source) {
      return updateSource(rows, id, source);
    },
    updateProgress(id, progress) {
      return updateProgress(rows, id, progress);
    },
    updateProgressPage(id, page) {
      return updateProgressPage(rows, id, page);
    },
    findBibliographicByIds(ids) {
      return findBibliographic(rows, bibliographic, ids);
    },
    writeBibliographic(id, fields) {
      bibliographic.set(id, fields);
    },
  };
}

export function seedLibrary(
  repository: FakeLibraryRepository,
  seed: FakeLibrarySeed,
): void {
  const record = seedRecord(seed);
  const inserted = repository.insert(record);
  if (!inserted.ok) {
    throw new Error(inserted.error.code);
  }
}

export function seedBibliographic(
  repository: FakeLibraryRepository,
  id: string,
  fields: FakeBibliographicSeed,
): void {
  repository.writeBibliographic(id, fields);
}

function seedRecord(seed: FakeLibrarySeed): LibraryRecord {
  const id = parseLibraryEntryId(seed.id);
  const fileName = parseFileName(seed.fileName);
  const title = parseTitle(seed.title);
  const addedAt = parseTimestamp(seed.addedAt);
  const openedAt =
    seed.openedAt === null ? null : parseTimestamp(seed.openedAt);
  const progressPage = parseProgressPage(seed.progressPage);
  if (
    id === undefined ||
    fileName === undefined ||
    title === undefined ||
    addedAt === undefined ||
    openedAt === undefined ||
    progressPage === undefined ||
    seed.originalPath.length === 0
  ) {
    throw new Error("rejected");
  }
  return {
    id,
    fileName,
    title,
    originalPath: seed.originalPath,
    addedAt,
    openedAt,
    progressPage,
  };
}

function found(
  rows: readonly LibraryRecord[],
  id: LibraryRecord["id"],
): Result<LibraryRecord | null, LibraryFailure> {
  const match = rows.find((row) => row.id === id);
  return { ok: true, value: match ?? null };
}

function findBibliographic(
  rows: readonly LibraryRecord[],
  bibliographic: ReadonlyMap<string, FakeBibliographicSeed>,
  ids: readonly LibraryRecord["id"][],
): Result<readonly BibliographicFields[], LibraryFailure> {
  const foundRows: BibliographicFields[] = [];
  for (const id of ids) {
    const row = rows.find((item) => item.id === id);
    if (row === undefined) {
      continue;
    }
    const extra = bibliographic.get(id);
    foundRows.push({
      documentId: row.id,
      title: row.title,
      authors: extra?.authors ?? [],
      year: extra?.year ?? null,
      doi: extra?.doi ?? null,
      arxivId: extra?.arxivId ?? null,
      arxivVersion: extra?.arxivVersion ?? null,
    });
  }
  return { ok: true, value: foundRows };
}

function insertRow(
  rows: LibraryRecord[],
  record: LibraryRecord,
  failInsert: boolean,
): Result<void, LibraryFailure> {
  if (failInsert || rows.some((row) => row.id === record.id)) {
    return { ok: false, error: libraryFailure("rejected") };
  }
  rows.push(record);
  return { ok: true, value: undefined };
}

function updateSource(
  rows: LibraryRecord[],
  id: LibraryRecord["id"],
  source: LibrarySourceUpdate,
): Result<LibraryRecord, LibraryFailure> {
  const index = rows.findIndex((row) => row.id === id);
  const current = rows[index];
  const fileName = parseFileName(source.fileName);
  if (current === undefined || fileName === undefined) {
    return { ok: false, error: libraryFailure("not_found") };
  }
  const next = {
    ...current,
    originalPath: source.originalPath,
    fileName,
  };
  rows[index] = next;
  return { ok: true, value: next };
}

function updateProgress(
  rows: LibraryRecord[],
  id: LibraryRecord["id"],
  progress: LibraryProgressUpdate,
): Result<LibraryRecord, LibraryFailure> {
  const index = rows.findIndex((row) => row.id === id);
  const current = rows[index];
  if (current === undefined) {
    return { ok: false, error: libraryFailure("not_found") };
  }
  const next = {
    ...current,
    openedAt: progress.openedAt,
    progressPage: progress.progressPage,
  };
  rows[index] = next;
  return { ok: true, value: next };
}

function updateProgressPage(
  rows: LibraryRecord[],
  id: LibraryRecord["id"],
  page: number,
): Result<LibraryRecord, LibraryFailure> {
  const index = rows.findIndex((row) => row.id === id);
  const current = rows[index];
  if (current === undefined) {
    return { ok: false, error: libraryFailure("not_found") };
  }
  const next = {
    ...current,
    progressPage: page,
  };
  rows[index] = next;
  return { ok: true, value: next };
}
