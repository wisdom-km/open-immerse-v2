import type { ReactElement } from "react";

import { LibraryTable } from "./library-table.js";
import { MarkdownRecentList } from "./markdown-recent-list.js";
import type {
  ColumnSort,
  LibraryRow,
  MarkdownRecentItem,
  SortField,
} from "./screen-model.js";

export function LibraryRecent(props: {
  readonly rows: readonly LibraryRow[];
  readonly sort: ColumnSort | undefined;
  readonly selectedId: string;
  readonly markdownRecent: readonly MarkdownRecentItem[];
  readonly onSort: (field: SortField) => void;
  readonly onSelect: (id: string) => void;
  readonly onOpen?: ((id: string) => void) | undefined;
  readonly onOpenMarkdown?: ((recentId: string) => void) | undefined;
  readonly onRemoveMarkdownRecent?: ((recentId: string) => void) | undefined;
  readonly onRevealMarkdownRecent?: ((recentId: string) => void) | undefined;
}): ReactElement {
  return (
    <div>
      <section>
        <h2>
          <PdfRecentIcon />
          最近 PDF
        </h2>
        <LibraryTable
          rows={props.rows}
          sort={props.sort}
          selectedId={props.selectedId}
          onSort={props.onSort}
          onSelect={props.onSelect}
          onOpen={props.onOpen}
        />
      </section>
      <section>
        <h2>
          <MarkdownRecentIcon />
          最近本地 Markdown
        </h2>
        <MarkdownRecentList
          items={props.markdownRecent}
          onOpen={props.onOpenMarkdown}
          onRemove={props.onRemoveMarkdownRecent}
          onReveal={props.onRevealMarkdownRecent}
        />
      </section>
    </div>
  );
}

function PdfRecentIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      focusable="false"
    >
      <path
        d="M4 1.5h5.2L12.5 5v9.5H4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M9.2 1.5V5H12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function MarkdownRecentIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      focusable="false"
    >
      <path
        d="M3.5 2.5h9v11h-9z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M5.2 10.2V5.8L8 8.4l2.8-2.6v4.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}
