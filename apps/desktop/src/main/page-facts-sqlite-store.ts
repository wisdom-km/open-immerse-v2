import type { AppStorage, SqlValue } from "@oi/platform-node";

import type {
  ExtractedPage,
  IngestResult,
  PageFactsStore,
  PageTranslationStatus,
  PageWorkFacts,
  WholePageRecognition,
} from "./ingest-local-types.js";

const rejected: IngestResult<never> = {
  ok: false,
  error: { code: "rejected", retryable: false },
};

export type PageFactsSqliteStore = PageFactsStore & {
  readonly dropDocument: (documentId: string) => void;
  readonly dropAll: () => void;
};

export function createPageFactsSqliteStore(
  storage: AppStorage,
): PageFactsSqliteStore {
  storage.execute(factsTableSql());
  resetUnfinishedExtracted(storage);
  const images = new Map<string, ExtractedPage["image"]>();
  return {
    read: (documentId, page) => readFacts(storage, documentId, page),
    writeExtracted: (documentId, extracted) =>
      writeExtracted(storage, images, documentId, extracted),
    readExtracted: (documentId, page) =>
      readExtracted(storage, images, documentId, page),
    clearExtracted: (documentId, page) =>
      clearExtracted(storage, images, documentId, page),
    writeRecognition: (documentId, recognition) =>
      writeRecognition(storage, documentId, recognition),
    readRecognition: (documentId, page) =>
      readRecognition(storage, documentId, page),
    markRecognitionFailure: (documentId, page, retryable) => {
      images.delete(pageKey(documentId, page));
      return patchFacts(storage, documentId, page, {
        recognitionFailed: true,
        recognitionRetryable: retryable,
      });
    },
    markAdopted: (documentId, page) => {
      images.delete(pageKey(documentId, page));
      return patchFacts(storage, documentId, page, {
        adopted: true,
        recognized: true,
      });
    },
    markTranslation: (documentId, page, status) =>
      patchFacts(storage, documentId, page, translationPatch(status)),
    dropDocument(documentId) {
      dropDocumentImages(images, documentId);
      resetUnfinishedExtracted(storage, documentId);
    },
    dropAll() {
      images.clear();
      resetUnfinishedExtracted(storage);
    },
  };
}

function clearExtracted(
  storage: AppStorage,
  images: Map<string, ExtractedPage["image"]>,
  documentId: string,
  page: number,
): IngestResult<void> {
  return mutate(documentId, page, () => {
    images.delete(pageKey(documentId, page));
    const current = loadOrEmpty(storage, documentId, page);
    upsert(storage, documentId, page, {
      facts: { ...current, extracted: false, page },
      textLayerJson: jsonColumn(storage, documentId, page, "text_layer_json"),
      recognitionJson: jsonColumn(
        storage,
        documentId,
        page,
        "recognition_json",
      ),
    });
  });
}

function resetUnfinishedExtracted(
  storage: AppStorage,
  documentId?: string,
): void {
  if (documentId === undefined) {
    storage.execute(
      `UPDATE ing_page_facts SET extracted = 0
       WHERE adopted = 0 AND extracted = 1`,
    );
    return;
  }
  storage.execute(
    `UPDATE ing_page_facts SET extracted = 0
     WHERE document_id = ? AND adopted = 0 AND extracted = 1`,
    [documentId],
  );
}

function writeExtracted(
  storage: AppStorage,
  images: Map<string, ExtractedPage["image"]>,
  documentId: string,
  extracted: ExtractedPage,
): IngestResult<void> {
  return mutate(documentId, extracted.page, () => {
    const current = loadOrEmpty(storage, documentId, extracted.page);
    upsert(storage, documentId, extracted.page, {
      facts: {
        ...current,
        extracted: true,
        textLayer: extracted.textLayer.textLayer,
      },
      textLayerJson: JSON.stringify(extracted.textLayer),
      recognitionJson: jsonColumn(
        storage,
        documentId,
        extracted.page,
        "recognition_json",
      ),
    });
    images.set(pageKey(documentId, extracted.page), copyImage(extracted.image));
  });
}

function readExtracted(
  storage: AppStorage,
  images: Map<string, ExtractedPage["image"]>,
  documentId: string,
  page: number,
): IngestResult<ExtractedPage | null> {
  if (!validKey(documentId, page)) {
    return rejected;
  }
  try {
    const image = images.get(pageKey(documentId, page));
    const textLayer = parseTextLayer(
      jsonColumn(storage, documentId, page, "text_layer_json"),
    );
    if (image === undefined || textLayer === undefined) {
      return { ok: true, value: null };
    }
    return { ok: true, value: { page, image: copyImage(image), textLayer } };
  } catch {
    return rejected;
  }
}

function writeRecognition(
  storage: AppStorage,
  documentId: string,
  recognition: WholePageRecognition,
): IngestResult<void> {
  return mutate(documentId, recognition.page, () => {
    const current = loadOrEmpty(storage, documentId, recognition.page);
    upsert(storage, documentId, recognition.page, {
      facts: {
        ...current,
        recognized: true,
        recognitionFailed: false,
        recognitionRetryable: false,
      },
      textLayerJson: jsonColumn(
        storage,
        documentId,
        recognition.page,
        "text_layer_json",
      ),
      recognitionJson: JSON.stringify(recognition),
    });
  });
}

function readFacts(
  storage: AppStorage,
  documentId: string,
  page: number,
): IngestResult<PageWorkFacts> {
  return validKey(documentId, page)
    ? tryRead(() => loadOrEmpty(storage, documentId, page))
    : rejected;
}

function readRecognition(
  storage: AppStorage,
  documentId: string,
  page: number,
): IngestResult<WholePageRecognition | null> {
  if (!validKey(documentId, page)) {
    return rejected;
  }
  try {
    const raw = jsonColumn(storage, documentId, page, "recognition_json");
    if (raw === null) {
      return { ok: true, value: null };
    }
    const parsed = parseRecognition(raw);
    return parsed === undefined ? rejected : { ok: true, value: parsed };
  } catch {
    return rejected;
  }
}

function patchFacts(
  storage: AppStorage,
  documentId: string,
  page: number,
  patch: Partial<PageWorkFacts>,
): IngestResult<void> {
  return mutate(documentId, page, () => {
    upsert(storage, documentId, page, {
      facts: { ...loadOrEmpty(storage, documentId, page), ...patch, page },
      textLayerJson: jsonColumn(storage, documentId, page, "text_layer_json"),
      recognitionJson: jsonColumn(
        storage,
        documentId,
        page,
        "recognition_json",
      ),
    });
  });
}

function mutate(
  documentId: string,
  page: number,
  work: () => void,
): IngestResult<void> {
  if (!validKey(documentId, page)) {
    return rejected;
  }
  try {
    work();
    return { ok: true, value: undefined };
  } catch {
    return rejected;
  }
}

function tryRead<T>(work: () => T): IngestResult<T> {
  try {
    return { ok: true, value: work() };
  } catch {
    return rejected;
  }
}

function upsert(
  storage: AppStorage,
  documentId: string,
  page: number,
  row: {
    readonly facts: PageWorkFacts;
    readonly textLayerJson: string | null;
    readonly recognitionJson: string | null;
  },
): void {
  const facts = row.facts;
  storage.execute(
    `INSERT INTO ing_page_facts (
      document_id, page, extracted, text_layer, recognized, adopted,
      translation_complete, recognition_failed, recognition_retryable,
      translation_failed, translation_retryable, text_layer_json, recognition_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(document_id, page) DO UPDATE SET
      extracted = excluded.extracted, text_layer = excluded.text_layer,
      recognized = excluded.recognized, adopted = excluded.adopted,
      translation_complete = excluded.translation_complete,
      recognition_failed = excluded.recognition_failed,
      recognition_retryable = excluded.recognition_retryable,
      translation_failed = excluded.translation_failed,
      translation_retryable = excluded.translation_retryable,
      text_layer_json = excluded.text_layer_json,
      recognition_json = excluded.recognition_json`,
    factParams(documentId, page, facts, row),
  );
}

function factParams(
  documentId: string,
  page: number,
  facts: PageWorkFacts,
  row: {
    readonly textLayerJson: string | null;
    readonly recognitionJson: string | null;
  },
): SqlValue[] {
  return [
    documentId,
    page,
    bit(facts.extracted),
    facts.textLayer,
    bit(facts.recognized),
    bit(facts.adopted),
    bit(facts.translationComplete),
    bit(facts.recognitionFailed),
    bit(facts.recognitionRetryable),
    bit(facts.translationFailed),
    bit(facts.translationRetryable),
    row.textLayerJson,
    row.recognitionJson,
  ];
}

function loadOrEmpty(
  storage: AppStorage,
  documentId: string,
  page: number,
): PageWorkFacts {
  const row = storage.query(
    `SELECT extracted, text_layer, recognized, adopted, translation_complete,
            recognition_failed, recognition_retryable, translation_failed,
            translation_retryable
     FROM ing_page_facts WHERE document_id = ? AND page = ?`,
    [documentId, page],
  );
  return row === undefined ? emptyFacts(page) : hydrateFacts(page, row);
}

function hydrateFacts(
  page: number,
  row: Record<string, unknown>,
): PageWorkFacts {
  return {
    page,
    extracted: flag(row.extracted),
    textLayer: textLayerKind(row.text_layer),
    recognized: flag(row.recognized),
    adopted: flag(row.adopted),
    translationComplete: flag(row.translation_complete),
    recognitionFailed: flag(row.recognition_failed),
    recognitionRetryable: flag(row.recognition_retryable),
    translationFailed: flag(row.translation_failed),
    translationRetryable: flag(row.translation_retryable),
  };
}

function jsonColumn(
  storage: AppStorage,
  documentId: string,
  page: number,
  column: "text_layer_json" | "recognition_json",
): string | null {
  const row = storage.query(
    `SELECT ${column} AS payload FROM ing_page_facts WHERE document_id = ? AND page = ?`,
    [documentId, page],
  );
  return typeof row?.payload === "string" ? row.payload : null;
}

function parseTextLayer(
  raw: string | null,
): ExtractedPage["textLayer"] | undefined {
  const record = parseObject(raw);
  const page = record === undefined ? undefined : readPage(record.page);
  const textLayer =
    record === undefined ? null : textLayerKind(record.textLayer);
  if (record === undefined || page === undefined || textLayer === null) {
    return undefined;
  }
  if (!Array.isArray(record.glyphs)) {
    return undefined;
  }
  return {
    page,
    textLayer,
    glyphs: record.glyphs as ExtractedPage["textLayer"]["glyphs"],
  };
}

function parseRecognition(
  raw: string | null,
): WholePageRecognition | undefined {
  const record = parseObject(raw);
  const page = record === undefined ? undefined : readPage(record.page);
  if (
    record === undefined ||
    page === undefined ||
    !Array.isArray(record.blocks)
  ) {
    return undefined;
  }
  return { page, blocks: record.blocks as WholePageRecognition["blocks"] };
}

function parseObject(raw: string | null): Record<string, unknown> | undefined {
  if (raw === null) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return asRecord(parsed);
  } catch {
    return undefined;
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function factsTableSql(): string {
  return `CREATE TABLE IF NOT EXISTS ing_page_facts (
    document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
    page INTEGER NOT NULL CHECK (page >= 1),
    extracted INTEGER NOT NULL CHECK (extracted IN (0, 1)),
    text_layer TEXT CHECK (
      text_layer IS NULL OR text_layer IN ('trusted', 'untrusted', 'none')
    ),
    recognized INTEGER NOT NULL CHECK (recognized IN (0, 1)),
    adopted INTEGER NOT NULL CHECK (adopted IN (0, 1)),
    translation_complete INTEGER NOT NULL CHECK (translation_complete IN (0, 1)),
    recognition_failed INTEGER NOT NULL CHECK (recognition_failed IN (0, 1)),
    recognition_retryable INTEGER NOT NULL CHECK (recognition_retryable IN (0, 1)),
    translation_failed INTEGER NOT NULL CHECK (translation_failed IN (0, 1)),
    translation_retryable INTEGER NOT NULL CHECK (translation_retryable IN (0, 1)),
    text_layer_json TEXT,
    recognition_json TEXT,
    PRIMARY KEY (document_id, page)
  )`;
}

function translationPatch(
  status: PageTranslationStatus,
): Partial<PageWorkFacts> {
  return {
    translationComplete: status.complete,
    translationFailed: status.failed,
    translationRetryable: status.retryable,
  };
}

function emptyFacts(page: number): PageWorkFacts {
  return {
    page,
    extracted: false,
    textLayer: null,
    recognized: false,
    adopted: false,
    translationComplete: false,
    recognitionFailed: false,
    recognitionRetryable: false,
    translationFailed: false,
    translationRetryable: false,
  };
}

function copyImage(image: ExtractedPage["image"]): ExtractedPage["image"] {
  return {
    page: image.page,
    mimeType: image.mimeType,
    bytes: Uint8Array.from(image.bytes),
  };
}

function validKey(documentId: string, page: number): boolean {
  return documentId.length > 0 && Number.isInteger(page) && page >= 1;
}

function pageKey(documentId: string, page: number): string {
  return `${documentId}:${String(page)}`;
}

function dropDocumentImages(
  images: Map<string, ExtractedPage["image"]>,
  documentId: string,
): void {
  const prefix = `${documentId}:`;
  for (const key of [...images.keys()]) {
    if (key.startsWith(prefix)) {
      images.delete(key);
    }
  }
}

function bit(value: boolean): SqlValue {
  return value ? 1 : 0;
}

function flag(value: unknown): boolean {
  return value === 1 || value === true;
}

function textLayerKind(value: unknown): PageWorkFacts["textLayer"] {
  if (value === "trusted" || value === "untrusted" || value === "none") {
    return value;
  }
  return null;
}

function readPage(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    return undefined;
  }
  return value;
}
