import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { termsStateSchema } from "@oi/contracts";
import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { Value } from "@sinclair/typebox/value";
import { expect, it } from "vitest";

import {
  applyTermExtractionMigrations,
  createSqliteTermStore,
  termExtractionMigrationsDirectory,
} from "../../src/adapters/index.js";
import {
  createAnswerExtractionConsent,
  createGetTerms,
} from "../../src/index.js";
import {
  createFakeBudgetGate,
  createFakeEgress,
  createFakeTermExtractionProvider,
  createFixedClock,
  createFixedConfig,
  createFixedQuotes,
  createMemoryTextLayer,
  createRecordingConsent,
  createRecordingEvents,
  createSequentialJobIds,
} from "../../src/testing/index.js";

const DOCUMENT_ID = "ab".repeat(32);

it("persists extracted terms in sqlite and reloads a ready state", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-term-e2e-"));
  try {
    const first = openTerms(root);
    applyTermExtractionMigrations(first);
    const answered = await runOnce(first);
    expect(answered.ok && answered.value.status).toBe("ready");
    if (answered.ok) {
      expect(Value.Check(termsStateSchema, answered.value)).toBe(true);
    }
    first.close();

    const second = openTerms(root);
    const store = createSqliteTermStore(second, createFixedClock());
    const getTerms = createGetTerms({
      store,
      textLayer: createMemoryTextLayer([
        {
          documentId: DOCUMENT_ID,
          pages: [
            {
              page: 1,
              blockId: "b1",
              sourceBlockId: "sb1",
              text: "Attention is all you need.",
            },
          ],
        },
      ]),
      config: createFixedConfig(),
      provider: createFakeTermExtractionProvider({
        ok: true,
        text: '{"terms":[]}',
      }),
      budget: createFakeBudgetGate(),
      egress: createFakeEgress(),
      consent: createRecordingConsent(),
      quotes: createFixedQuotes(),
      events: createRecordingEvents(),
      jobs: createSequentialJobIds(),
      clock: createFixedClock(),
    });
    const state = await getTerms(DOCUMENT_ID);
    expect(state.ok && state.value.status).toBe("ready");
    if (state.ok && state.value.status === "ready") {
      expect(state.value.terms[0]?.surface).toBe("attention");
    }
    second.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

async function runOnce(storage: AppStorage) {
  const store = createSqliteTermStore(storage, createFixedClock());
  const answer = createAnswerExtractionConsent({
    store,
    textLayer: createMemoryTextLayer([
      {
        documentId: DOCUMENT_ID,
        pages: [
          {
            page: 1,
            blockId: "b1",
            sourceBlockId: "sb1",
            text: "Attention is all you need.",
          },
        ],
      },
    ]),
    config: createFixedConfig(),
    provider: createFakeTermExtractionProvider({
      ok: true,
      text: JSON.stringify({
        terms: [
          {
            surface: "attention",
            translation: "注意力",
            blockId: "b1",
            sourceBlockId: "sb1",
          },
        ],
      }),
    }),
    budget: createFakeBudgetGate(),
    egress: createFakeEgress(),
    consent: createRecordingConsent(),
    quotes: createFixedQuotes(),
    events: createRecordingEvents(),
    jobs: createSequentialJobIds(),
    clock: createFixedClock(),
  });
  return answer(DOCUMENT_ID, "once");
}

function openTerms(root: string): AppStorage {
  const migrations = readSliceMigrations(
    "term-extraction",
    termExtractionMigrationsDirectory(),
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
  return opened.value;
}
