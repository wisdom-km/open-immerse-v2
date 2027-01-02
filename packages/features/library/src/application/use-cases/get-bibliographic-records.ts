import type { BibliographicRecord } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { toBibliographicRecord } from "../../domain/bibliographic-record.js";
import {
  parseLibraryEntryId,
  type LibraryEntryId,
} from "../../domain/document-identity.js";
import {
  libraryFailure,
  type LibraryFailure,
} from "../../domain/library-failure.js";
import type { LibraryBibliographicRead } from "../ports/library-repository.js";

export type GetBibliographicRecordsInput = {
  readonly documentIds: readonly string[];
};

export type GetBibliographicRecords = (
  input: GetBibliographicRecordsInput,
) => Result<BibliographicRecord[], LibraryFailure>;

export function createGetBibliographicRecords(
  repository: LibraryBibliographicRead,
): GetBibliographicRecords {
  return (input) => getBibliographicRecords(repository, input);
}

/**
 * 按请求里首次出现的顺序返回已有文献。
 * 重复 ID 只保留第一次；无法解析或不存在的 ID 跳过，整次调用仍成功。
 */
function getBibliographicRecords(
  repository: LibraryBibliographicRead,
  input: GetBibliographicRecordsInput,
): Result<BibliographicRecord[], LibraryFailure> {
  if (!Array.isArray(input.documentIds)) {
    return { ok: false, error: libraryFailure("rejected") };
  }
  const ordered = uniqueParsedIds(input.documentIds);
  if (ordered.length === 0) {
    return { ok: true, value: [] };
  }
  const found = repository.findBibliographicByIds(ordered);
  if (!found.ok) {
    return found;
  }
  return { ok: true, value: recordsInOrder(ordered, found.value) };
}

function uniqueParsedIds(documentIds: readonly string[]): LibraryEntryId[] {
  const seen = new Set<string>();
  const ordered: LibraryEntryId[] = [];
  for (const raw of documentIds) {
    const id = parseLibraryEntryId(raw);
    if (id === undefined || seen.has(id)) {
      continue;
    }
    seen.add(id);
    ordered.push(id);
  }
  return ordered;
}

function recordsInOrder(
  ordered: readonly LibraryEntryId[],
  rows: readonly Parameters<typeof toBibliographicRecord>[0][],
): BibliographicRecord[] {
  const byId = new Map(rows.map((row) => [row.documentId, row]));
  const records: BibliographicRecord[] = [];
  for (const id of ordered) {
    const row = byId.get(id);
    if (row === undefined) {
      continue;
    }
    const record = toBibliographicRecord(row);
    if (record === undefined) {
      continue;
    }
    records.push(record);
  }
  return records;
}
