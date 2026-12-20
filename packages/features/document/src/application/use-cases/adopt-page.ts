import type { PageTextLayerExtract, WholePageRecognition } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { AdoptedPage } from "../../domain/accepted-revision.js";
import { adoptedPageValid } from "../../domain/accepted-revision.js";
import {
  contentDigest,
  revisionIdForDigest,
  sameAdoptedContent,
} from "../../domain/adopt-policy.js";
import { assignStableBlockIds } from "../../domain/block-id.js";
import { bboxAlign } from "../../domain/bbox-align.js";
import {
  documentFailure,
  type DocumentFailure,
} from "../../domain/document-failure.js";
import type { DocumentRepository } from "../ports/document-repository.js";

export type AdoptPageInput = {
  readonly documentId: string;
  readonly recognition: WholePageRecognition;
  readonly textLayer: PageTextLayerExtract;
};

export type AdoptPage = (
  input: AdoptPageInput,
) => Result<AdoptedPage, DocumentFailure>;

export function createAdoptPage(repository: DocumentRepository): AdoptPage {
  return (input) => adoptPage(repository, input);
}

function adoptPage(
  repository: DocumentRepository,
  input: AdoptPageInput,
): Result<AdoptedPage, DocumentFailure> {
  if (input.documentId.length === 0) {
    return { ok: false, error: documentFailure("rejected") };
  }
  if (input.recognition.page !== input.textLayer.page) {
    return { ok: false, error: documentFailure("page_mismatch") };
  }
  const aligned = alignedPage(input);
  if (!adoptedPageValid(aligned)) {
    return { ok: false, error: documentFailure("rejected") };
  }
  return writeIfChanged(repository, aligned);
}

function alignedPage(input: AdoptPageInput): AdoptedPage {
  const stable = assignStableBlockIds(input.recognition);
  const aligned = bboxAlign(stable, input.textLayer);
  const digest = contentDigest(aligned.page, aligned.blocks);
  return {
    documentId: input.documentId,
    page: aligned.page,
    revisionId: revisionIdForDigest(digest),
    contentDigest: digest,
    blocks: aligned.blocks,
  };
}

function writeIfChanged(
  repository: DocumentRepository,
  next: AdoptedPage,
): Result<AdoptedPage, DocumentFailure> {
  const current = repository.readAdoptedPage(next.documentId, next.page);
  if (!current.ok) {
    return current;
  }
  if (
    current.value !== null &&
    sameAdoptedContent(current.value.contentDigest, next.contentDigest)
  ) {
    return { ok: true, value: current.value };
  }
  return repository.writeAdoptedPage(next);
}
