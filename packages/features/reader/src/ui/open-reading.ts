import { clampPage } from "../pure.js";

import { MISSING_DOCUMENT, UNREADABLE_PDF } from "./copy.js";
import type { PageBox } from "./render-scale.js";
import {
  assetUrl,
  type OpenedPdf,
  type Pair,
  type PdfCancel,
  type PdfPaint,
  type ReaderClient,
} from "./reader-client.js";

export type ReadingView = {
  readonly sentence: string | undefined;
  readonly pair: Pair | undefined;
  readonly pageCount: number | undefined;
  readonly page: number | undefined;
  readonly lostPlace: boolean;
  readonly canWrite: boolean;
  readonly paint: PdfPaint | undefined;
  readonly cancel: PdfCancel | undefined;
  readonly close: () => Promise<void>;
  readonly boxes: readonly PageBox[];
};

export async function openReading(
  client: ReaderClient,
  id: string,
): Promise<ReadingView> {
  const opened = await client.openDocument(id);
  if (!opened.ok) {
    return blocked(opened.code);
  }
  const bound = await client.bind(id);
  if (!bound.ok) {
    return blocked(bound.code);
  }
  const pair = { id: bound.id, generation: bound.generation };
  return loadPair(client, pair, bound.assetId);
}

export function unreadableReading(): ReadingView {
  return blocked("other");
}

async function loadPair(
  client: ReaderClient,
  pair: Pair,
  assetId: string,
): Promise<ReadingView> {
  const [progressResult, pdfResult] = await Promise.allSettled([
    client.readPage(pair.id, pair.generation),
    client.openPdf(assetUrl(assetId)),
  ]);
  const pdf = pdfResult.status === "fulfilled" ? pdfResult.value : undefined;
  if (progressResult.status === "rejected" || pdfResult.status === "rejected") {
    await releaseFailedOpen(client, pair, pdf);
    return unreadableReading();
  }
  if (pdf === undefined) {
    return blocked("other", pair);
  }
  return placed(progressResult.value, pdf, pair);
}

async function releaseFailedOpen(
  client: ReaderClient,
  pair: Pair,
  pdf: OpenedPdf | undefined,
): Promise<void> {
  try {
    await pdf?.close();
  } finally {
    await client.revoke(pair.id, pair.generation);
  }
}

function placed(
  progress: Awaited<ReturnType<ReaderClient["readPage"]>>,
  pdf: NonNullable<Awaited<ReturnType<ReaderClient["openPdf"]>>>,
  pair: Pair,
): ReadingView {
  if (!progress.ok || !samePair(progress, pair)) {
    return firstPage(pair, pdf, true);
  }
  if (progress.progressPage === null) {
    return firstPage(pair, pdf, false);
  }
  const page = clampPage(progress.progressPage, pdf.pageCount);
  if (page === undefined) {
    return blocked("other", pair, pdf);
  }
  return ready(pair, pdf, page, false);
}

function firstPage(
  pair: Pair,
  pdf: NonNullable<Awaited<ReturnType<ReaderClient["openPdf"]>>>,
  lostPlace: boolean,
): ReadingView {
  const page = clampPage(1, pdf.pageCount);
  if (page === undefined) {
    return blocked("other", pair, pdf);
  }
  return ready(pair, pdf, page, lostPlace);
}

function ready(
  pair: Pair,
  pdf: OpenedPdf,
  page: number,
  lostPlace: boolean,
): ReadingView {
  return {
    sentence: undefined,
    pair,
    pageCount: pdf.pageCount,
    page,
    lostPlace,
    canWrite: !lostPlace,
    paint: (pageNumber, canvas, zoom, textLayer) =>
      pdf.paint(pageNumber, canvas, zoom, textLayer),
    cancel(canvas) {
      pdf.cancel(canvas);
    },
    close: () => pdf.close(),
    boxes: pdf.boxes ?? [],
  };
}

function blocked(code: string, pair?: Pair, pdf?: OpenedPdf): ReadingView {
  return {
    sentence: code === "not_found" ? MISSING_DOCUMENT : UNREADABLE_PDF,
    pair,
    pageCount: undefined,
    page: undefined,
    lostPlace: false,
    canWrite: false,
    paint: undefined,
    cancel: undefined,
    close: () => pdf?.close() ?? Promise.resolve(),
    boxes: [],
  };
}

function samePair(
  progress: { readonly id: string; readonly generation: number },
  pair: Pair,
): boolean {
  return progress.id === pair.id && progress.generation === pair.generation;
}
