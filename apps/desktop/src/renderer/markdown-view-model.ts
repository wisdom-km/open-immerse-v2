import type {
  MarkdownOpenErrorCode,
  MarkdownReaderView,
} from "@oi/feature-markdown/ui";
import { isMarkdownOpenErrorCode } from "@oi/feature-markdown/ui";

import type { MarkdownOpened } from "./markdown-client.js";

export type LibraryImportResult =
  | {
      readonly ok: true;
      readonly value:
        | { readonly kind: "markdown" }
        | {
            readonly duplicate: boolean;
            readonly entry: { readonly id: string };
          };
    }
  | { readonly ok: false; readonly error: { readonly code: string } };

export function readyMarkdownView(
  opened: MarkdownOpened,
  flags: { readonly reloaded: boolean; readonly fileMissing: boolean },
): MarkdownReaderView {
  return {
    kind: "ready",
    fileName: opened.fileName,
    title: opened.title,
    truncated: opened.truncated,
    doc: opened.doc,
    links: opened.links,
    reloaded: flags.reloaded,
    fileMissing: flags.fileMissing,
  };
}

export function markdownErrorView(
  code: string,
):
  | { readonly kind: "error"; readonly code: MarkdownOpenErrorCode }
  | undefined {
  if (!isMarkdownOpenErrorCode(code)) {
    return undefined;
  }
  return { kind: "error", code };
}

export function isMarkdownImportSuccess(result: LibraryImportResult): boolean {
  return result.ok && "kind" in result.value;
}

export function importFailureCode(
  result: LibraryImportResult,
): string | undefined {
  if (result.ok) {
    return undefined;
  }
  return result.error.code;
}
