export { assignStableBlockIds, stableBlockId } from "./domain/block-id.js";
export { bboxAlign, bboxAlignDetailed } from "./domain/bbox-align.js";
export type {
  AlignFallback,
  DetailedAlignedBlock,
  DetailedBboxAlignResult,
} from "./domain/bbox-align.js";
export type { AdoptedPage } from "./domain/accepted-revision.js";
export { documentFailure } from "./domain/document-failure.js";
export type {
  DocumentCode,
  DocumentFailure,
} from "./domain/document-failure.js";
export type { DocumentRepository } from "./application/ports/document-repository.js";
export { createAdoptPage } from "./application/use-cases/adopt-page.js";
export type {
  AdoptPage,
  AdoptPageInput,
} from "./application/use-cases/adopt-page.js";
export { createGetAdoptedPage } from "./application/use-cases/get-adopted-page.js";
export type {
  GetAdoptedPage,
  GetAdoptedPageInput,
} from "./application/use-cases/get-adopted-page.js";
export { createListAdoptedPages } from "./application/use-cases/list-adopted-pages.js";
export type {
  ListAdoptedPages,
  ListAdoptedPagesInput,
} from "./application/use-cases/list-adopted-pages.js";
