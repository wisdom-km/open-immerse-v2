import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import { createSqliteNotesRepository } from "../../src/adapters/sqlite-notes-repository.js";
import { sampleNote } from "../support/note-fixture.js";

it("persists notes in nt_ tables and reads them back", () => {
  withNotes((storage) => {
    const repository = createSqliteNotesRepository(storage);
    const note = sampleNote();
    expect(repository.insert(note).ok).toBe(true);
    const found = repository.findById(note.id);
    expect(found.ok && found.value?.quote).toBe(note.quote);
    expect(found.ok && found.value?.anchor.blockId).toBe("b1");
    const listed = repository.listByDocument(note.documentId);
    expect(listed.ok && listed.value).toHaveLength(1);
    const updated = repository.update({
      ...note,
      body: "changed",
      updatedAt: "2027-01-02T00:00:00.000Z",
    });
    expect(updated.ok).toBe(true);
    expect(repository.findById(note.id).ok).toBe(true);
    const again = repository.findById(note.id);
    expect(again.ok && again.value?.body).toBe("changed");
    expect(repository.delete(note.id).ok).toBe(true);
    expect(repository.listByDocument(note.documentId).ok).toBe(true);
    const empty = repository.listByDocument(note.documentId);
    expect(empty.ok && empty.value).toHaveLength(0);
  });
});

it("round-trips a non-null bbox with width and height", () => {
  withNotes((storage) => {
    const repository = createSqliteNotesRepository(storage);
    const note = sampleNote({
      anchor: {
        ...sampleNote().anchor,
        bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
      },
    });
    expect(repository.insert(note).ok).toBe(true);
    const found = repository.findById(note.id);
    expect(found.ok && found.value?.anchor.bbox).toEqual({
      x: 0.1,
      y: 0.2,
      width: 0.3,
      height: 0.4,
    });
  });
});

it("rolls back a failed atomic reanchor write", () => {
  withNotes((storage) => {
    const repository = createSqliteNotesRepository(storage);
    const first = sampleNote();
    const second = sampleNote({
      id: "n2" as typeof first.id,
      quote: "second quote",
    });
    expect(repository.insert(first).ok).toBe(true);
    expect(repository.insert(second).ok).toBe(true);
    expect(() => {
      repository.runAtomically(() => {
        repository.update({
          ...first,
          body: "changed",
          updatedAt: "2027-01-02T00:00:00.000Z",
        });
        throw new Error("boom");
      });
    }).toThrow("boom");
    const found = repository.findById(first.id);
    expect(found.ok && found.value?.body).toBe(first.body);
  });
});

function withNotes(run: (storage: AppStorage) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-notes-"));
  const migrations = readSliceMigrations(
    "notes",
    fileURLToPath(new URL("../../migrations", import.meta.url)),
  );
  if (!migrations.ok) {
    throw new Error(migrations.error.code);
  }
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => 1_700_000_000_000 },
    migrations: migrations.value,
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  try {
    run(opened.value);
  } finally {
    opened.value.close();
    rmSync(root, { recursive: true, force: true });
  }
}
