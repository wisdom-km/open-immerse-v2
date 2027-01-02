import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { TextLayerPage } from "@oi/feature-term-extraction";
import { librarySourcePath, type AppStorage } from "@oi/platform-node";

type PdfjsTextItem = {
  readonly str?: string;
  readonly hasEOL?: boolean;
};

type PdfjsPage = {
  getTextContent(): Promise<{ readonly items: readonly unknown[] }>;
};

type PdfjsDocument = {
  readonly numPages: number;
  getPage(pageNumber: number): Promise<PdfjsPage>;
  cleanup(): Promise<void> | void;
};

type PdfjsModule = {
  getDocument(params: {
    readonly data: Uint8Array;
    readonly isEvalSupported: false;
    readonly standardFontDataUrl: string;
  }): {
    readonly promise: Promise<PdfjsDocument>;
  };
};

export async function pagesFromLocalPdf(
  storage: AppStorage,
  documentId: string,
): Promise<TextLayerPage[]> {
  const filePath = localPdfPath(storage, documentId);
  if (filePath === undefined) {
    return [];
  }
  try {
    return await pagesFromPdfBytes(new Uint8Array(readFileSync(filePath)));
  } catch {
    return [];
  }
}

function localPdfPath(
  storage: AppStorage,
  documentId: string,
): string | undefined {
  const stored = librarySourcePath(storage.layout, documentId);
  if (stored.ok && existsSync(stored.value)) {
    return stored.value;
  }
  return originalPdfPath(storage, documentId);
}

function originalPdfPath(
  storage: AppStorage,
  documentId: string,
): string | undefined {
  try {
    const row = storage.query(
      "SELECT original_path FROM lib_entries WHERE id = ?",
      [documentId],
    );
    if (
      typeof row?.original_path !== "string" ||
      row.original_path.length === 0
    ) {
      return undefined;
    }
    return existsSync(row.original_path) ? row.original_path : undefined;
  } catch {
    return undefined;
  }
}

async function pagesFromPdfBytes(bytes: Uint8Array): Promise<TextLayerPage[]> {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({
    data: bytes,
    isEvalSupported: false,
    standardFontDataUrl: standardFontDataUrl(),
  }).promise;
  try {
    const pages: TextLayerPage[] = [];
    for (let page = 1; page <= doc.numPages; page += 1) {
      const text = await pageText(doc, page);
      if (text.trim().length === 0) {
        continue;
      }
      const blockId = `p${String(page)}`;
      pages.push({ page, blockId, sourceBlockId: blockId, text });
    }
    return pages;
  } finally {
    await doc.cleanup();
  }
}

export function factoryDirectoryUrl(directory: string): string {
  const normalized = directory.replaceAll("\\", "/").replace(/\/+$/, "");
  return `${normalized}/`;
}

export function standardFontDataUrl(): string {
  const require = createRequire(import.meta.url);
  const root = path.dirname(require.resolve("pdfjs-dist/package.json"));
  // pdfjs 在 Node 主进程用 fs.readFile 读这个前缀。file:// 字符串在 Node 22 会 ENOENT。
  // Electron 的 asar 补丁按文件系统路径读，不走 file://。
  // pdfjs-dist 要求尾字符必须是 `/`，Windows 的 `path.sep` 是 `\`。
  return factoryDirectoryUrl(path.join(root, "standard_fonts"));
}

async function pageText(
  doc: PdfjsDocument,
  pageNumber: number,
): Promise<string> {
  const page = await doc.getPage(pageNumber);
  const content = await page.getTextContent();
  return joinPdfTextItems(content.items);
}

export function joinPdfTextItems(items: readonly unknown[]): string {
  let text = "";
  for (const item of items) {
    if (!isTextItem(item) || item.str === undefined) {
      continue;
    }
    if (needsWordSpace(text, item.str)) {
      text += " ";
    }
    text += item.str;
    if (item.hasEOL === true) {
      text += "\n";
    }
  }
  return text;
}

function needsWordSpace(previous: string, next: string): boolean {
  if (previous.length === 0 || next.length === 0) {
    return false;
  }
  const last = previous.at(-1);
  const first = next.at(0);
  return (
    last !== undefined &&
    first !== undefined &&
    !isSpace(last) &&
    !isSpace(first)
  );
}

function isSpace(value: string): boolean {
  return /\s/u.test(value);
}

async function loadPdfjs(): Promise<PdfjsModule> {
  const loaded: unknown = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!isPdfjsModule(loaded)) {
    throw new Error("pdfjs");
  }
  return loaded;
}

function isPdfjsModule(value: unknown): value is PdfjsModule {
  if (
    typeof value !== "object" ||
    value === null ||
    !("getDocument" in value)
  ) {
    return false;
  }
  return typeof value.getDocument === "function";
}

function isTextItem(value: unknown): value is PdfjsTextItem {
  return typeof value === "object" && value !== null;
}
