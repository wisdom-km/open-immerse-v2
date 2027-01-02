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
const CITE_OPEN = /\[cite page=(\d+)(?: block=([^\]\s]+))?\]([\s\S]*)$/;
const CITE_PARTIAL_OPEN = /\[cite[^\]]*$/;
const MIN_EXCERPT_MATCH = 8;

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

/** 回答正文去掉引用标记，只保留摘录；引用列表仍由 citationsFromAnswer 给出。 */
export function stripCitationMarkers(markdown: string): string {
  const withoutComplete = markdown.replace(CITE_PATTERN, "$3");
  const open = CITE_OPEN.exec(withoutComplete);
  if (open !== null) {
    return `${withoutComplete.slice(0, open.index)}${open[3] ?? ""}`;
  }
  const partial = CITE_PARTIAL_OPEN.exec(withoutComplete);
  if (partial !== null) {
    return withoutComplete.slice(0, partial.index);
  }
  return withoutComplete;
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
    excerptOccurs(block.text, item.excerpt),
  );
  if (hits.length === 1) {
    return hits[0];
  }
  return undefined;
}

function excerptOccurs(haystack: string, excerpt: string): boolean {
  if (excerpt.length < MIN_EXCERPT_MATCH) {
    return false;
  }
  let from = 0;
  while (from <= haystack.length - excerpt.length) {
    const at = haystack.indexOf(excerpt, from);
    if (at < 0) {
      return false;
    }
    if (
      isTokenBoundary(haystack, at - 1) &&
      isTokenBoundary(haystack, at + excerpt.length)
    ) {
      return true;
    }
    from = at + 1;
  }
  return false;
}

function isTokenBoundary(text: string, index: number): boolean {
  if (index < 0 || index >= text.length) {
    return true;
  }
  return !/[A-Za-z0-9_]/.test(text[index] ?? "");
}
