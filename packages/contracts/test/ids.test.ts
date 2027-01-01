import { expect, expectTypeOf, it } from "vitest";

import type {
  AssetId,
  BlockId,
  CitationId,
  DocumentId,
  IdInvalid,
  IdKind,
  JobId,
  NoteId,
  PageRevisionId,
  QaMessageId,
  QaSessionId,
  ReservationId,
} from "../src/ids.js";
import {
  parseAssetId,
  parseBlockId,
  parseCitationId,
  parseDocumentId,
  parseJobId,
  parseNoteId,
  parsePageRevisionId,
  parseQaMessageId,
  parseQaSessionId,
  parseReservationId,
} from "../src/ids.js";
import type { Result } from "../src/result.js";

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

const documentDiffersFromPage: Equal<DocumentId, PageRevisionId> = false;
const pageDiffersFromBlock: Equal<PageRevisionId, BlockId> = false;
const blockDiffersFromJob: Equal<BlockId, JobId> = false;
const jobDiffersFromAsset: Equal<JobId, AssetId> = false;
const assetDiffersFromReservation: Equal<AssetId, ReservationId> = false;
const documentDiffersFromString: Equal<DocumentId, string> = false;
const noteDiffersFromQaSession: Equal<NoteId, QaSessionId> = false;
const qaSessionDiffersFromQaMessage: Equal<QaSessionId, QaMessageId> = false;
const qaMessageDiffersFromCitation: Equal<QaMessageId, CitationId> = false;
const citationDiffersFromNote: Equal<CitationId, NoteId> = false;

const cases: readonly {
  readonly kind: IdKind;
  readonly parse: (value: unknown) => Result<string, IdInvalid>;
}[] = [
  { kind: "DocumentId", parse: parseDocumentId },
  { kind: "PageRevisionId", parse: parsePageRevisionId },
  { kind: "BlockId", parse: parseBlockId },
  { kind: "JobId", parse: parseJobId },
  { kind: "AssetId", parse: parseAssetId },
  { kind: "ReservationId", parse: parseReservationId },
  { kind: "NoteId", parse: parseNoteId },
  { kind: "QaSessionId", parse: parseQaSessionId },
  { kind: "QaMessageId", parse: parseQaMessageId },
  { kind: "CitationId", parse: parseCitationId },
];

it("keeps branded ids distinct", () => {
  expectTypeOf(documentDiffersFromPage).toEqualTypeOf<false>();
  expectTypeOf(pageDiffersFromBlock).toEqualTypeOf<false>();
  expectTypeOf(blockDiffersFromJob).toEqualTypeOf<false>();
  expectTypeOf(jobDiffersFromAsset).toEqualTypeOf<false>();
  expectTypeOf(assetDiffersFromReservation).toEqualTypeOf<false>();
  expectTypeOf(documentDiffersFromString).toEqualTypeOf<false>();
  expectTypeOf(noteDiffersFromQaSession).toEqualTypeOf<false>();
  expectTypeOf(qaSessionDiffersFromQaMessage).toEqualTypeOf<false>();
  expectTypeOf(qaMessageDiffersFromCitation).toEqualTypeOf<false>();
  expectTypeOf(citationDiffersFromNote).toEqualTypeOf<false>();
});

it("brands the string when the value is a string", () => {
  for (const { kind, parse } of cases) {
    expect(parse(`id-${kind}`)).toEqual({ ok: true, value: `id-${kind}` });
  }
  expect(parseDocumentId("")).toEqual({ ok: true, value: "" });
  type ParsedDocument = Extract<
    ReturnType<typeof parseDocumentId>,
    { ok: true }
  >["value"];
  expectTypeOf<ParsedDocument>().toEqualTypeOf<DocumentId>();
});

it("returns id_invalid when the value is not a string", () => {
  for (const { kind, parse } of cases) {
    expect(parse(1)).toEqual({
      ok: false,
      error: { code: "id_invalid", kind },
    });
    expect(parse(null)).toEqual({
      ok: false,
      error: { code: "id_invalid", kind },
    });
    expect(parse(undefined)).toEqual({
      ok: false,
      error: { code: "id_invalid", kind },
    });
  }
});
