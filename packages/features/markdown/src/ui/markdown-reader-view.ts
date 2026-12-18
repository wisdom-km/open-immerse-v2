import type { MdDocumentWindow, ResolvedLink } from "@oi/contracts";

import type { MarkdownOpenErrorCode } from "./markdown-open-error-copy.js";

export type MarkdownReaderReady = {
  readonly fileName: string;
  readonly title: string;
  readonly truncated: boolean;
  readonly doc: MdDocumentWindow;
  readonly links: readonly ResolvedLink[];
  readonly reloaded: boolean;
  readonly fileMissing: boolean;
};

export type MarkdownReaderView =
  | { readonly kind: "loading" }
  | { readonly kind: "error"; readonly code: MarkdownOpenErrorCode }
  | ({ readonly kind: "ready" } & MarkdownReaderReady);

export type MarkdownReaderScreenProps = {
  readonly view: MarkdownReaderView;
  readonly onBack: () => void;
  readonly onRevealInFolder: () => void;
  readonly onOpenExternal: (url: string) => void;
};
