import type {
  BibliographicRecord,
  BlockId,
  Citation,
  CitationId,
  DocumentId,
  PageRevisionId,
} from "@oi/contracts";

export type CitationBlock = Readonly<{
  page: number;
  blockId: BlockId;
  text: string;
}>;

export type CitationCatalog = Readonly<{
  documentId: DocumentId;
  revisionId: PageRevisionId;
  blocks: readonly CitationBlock[];
  bibliographic: BibliographicRecord;
}>;

export type RawCitation = Readonly<{
  id: CitationId;
  excerpt: string;
  page: number | null;
  blockId: BlockId | null;
}>;

const CITE_PATTERN =
  /\[cite page=(\d+)(?: block=([^\]\s]+))?\]([\s\S]*?)\[\/cite\]/g;

export function parseAnswerCitations(markdown: string): readonly RawCitation[] {
  const found: RawCitation[] = [];
  const matcher = new RegExp(CITE_PATTERN.source, "g");
  let match = matcher.exec(markdown);
  let index = 0;
  while (match !== null) {
    index += 1;
    const page = Number(match[1]);
    const block = match[2];
    found.push({
      id: `cite-${String(index)}` as CitationId,
      excerpt: (match[3] ?? "").trim(),
      page: Number.isInteger(page) && page >= 1 ? page : null,
      blockId:
        block !== undefined && block.length > 0 ? (block as BlockId) : null,
    });
    match = matcher.exec(markdown);
  }
  return found;
}

/**
 * AC-15：能定位到目标版本的页与块时标 located；否则 unverified，不带 page/blockId。
 */
export function verifyCitations(
  raw: readonly RawCitation[],
  catalog: CitationCatalog,
): readonly Citation[] {
  return raw.map((item) => locateOne(item, catalog));
}

export function citationsFromAnswer(
  markdown: string,
  catalog: CitationCatalog,
): readonly Citation[] {
  return verifyCitations(parseAnswerCitations(markdown), catalog);
}

function locateOne(item: RawCitation, catalog: CitationCatalog): Citation {
  const located = findBlock(item, catalog);
  if (located !== undefined) {
    return {
      id: item.id,
      status: "located",
      documentId: catalog.documentId,
      revisionId: catalog.revisionId,
      page: located.page,
      blockId: located.blockId,
      excerpt: item.excerpt.length > 0 ? item.excerpt : located.text,
      title: catalog.bibliographic.title,
      authors: [...catalog.bibliographic.authors],
      year: catalog.bibliographic.year,
      doi: catalog.bibliographic.doi,
      arxivId: catalog.bibliographic.arxivId,
      arxivVersion: catalog.bibliographic.arxivVersion,
    };
  }
  return {
    id: item.id,
    status: "unverified",
    excerpt: item.excerpt,
    documentId: catalog.documentId,
    title: catalog.bibliographic.title,
    authors: [...catalog.bibliographic.authors],
    year: catalog.bibliographic.year,
    doi: catalog.bibliographic.doi,
    arxivId: catalog.bibliographic.arxivId,
    arxivVersion: catalog.bibliographic.arxivVersion,
  };
}

function findBlock(
  item: RawCitation,
  catalog: CitationCatalog,
): CitationBlock | undefined {
  if (item.page !== null && item.blockId !== null) {
    return catalog.blocks.find(
      (block) => block.page === item.page && block.blockId === item.blockId,
    );
  }
  if (item.excerpt.length === 0) {
    return undefined;
  }
  const hits = catalog.blocks.filter((block) =>
    block.text.includes(item.excerpt),
  );
  if (hits.length === 1) {
    return hits[0];
  }
  return undefined;
}
