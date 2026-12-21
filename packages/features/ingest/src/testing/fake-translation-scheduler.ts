import { ingestCancelled } from "../application/ports/ingest-cancel.js";
import { ingestPortFailure } from "../application/ports/ingest-port-failure.js";
import type {
  PageTranslationStatus,
  TranslationScheduler,
} from "../application/ports/translation-scheduler.js";

export type FakeTranslationScheduler = TranslationScheduler & {
  readonly calls: { documentId: string; page: number; revisionId: string }[];
  failPages: number[];
};

export function createFakeTranslationScheduler(): FakeTranslationScheduler {
  const calls: FakeTranslationScheduler["calls"] = [];
  const status = new Map<string, PageTranslationStatus>();
  const fake: FakeTranslationScheduler = {
    calls,
    failPages: [],
    status(input) {
      return {
        ok: true,
        value: status.get(key(input.documentId, input.revisionId)) ?? {
          complete: false,
          failed: false,
          retryable: true,
        },
      };
    },
    translatePage(input) {
      calls.push({
        documentId: input.documentId,
        page: input.page,
        revisionId: input.revisionId,
      });
      if (ingestCancelled(input.signal)) {
        return Promise.resolve({
          ok: false,
          error: ingestPortFailure("cancelled"),
        });
      }
      if (fake.failPages.includes(input.page)) {
        const failed = { complete: false, failed: true, retryable: true };
        status.set(key(input.documentId, input.revisionId), failed);
        return Promise.resolve({
          ok: false,
          error: ingestPortFailure("provider_failed"),
        });
      }
      const done = { complete: true, failed: false, retryable: false };
      status.set(key(input.documentId, input.revisionId), done);
      return Promise.resolve({ ok: true, value: done });
    },
  };
  return fake;
}

function key(documentId: string, revisionId: string): string {
  return `${documentId}:${revisionId}`;
}
