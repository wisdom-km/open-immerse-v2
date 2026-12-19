import type { ReactElement } from "react";

import { DropOverlay } from "./drop-overlay.js";
import { LibraryEmpty } from "./library-empty.js";
import { LibraryNav } from "./library-nav.js";
import { LibraryRecent } from "./library-recent.js";
import { LibrarySkeleton } from "./library-skeleton.js";
import { LibraryStatus } from "./library-status.js";
import { LibraryTable } from "./library-table.js";
import type { ImportResult, MarkdownRecentItem } from "./screen-model.js";
import { useFileDrop } from "./use-drop.js";
import { useLibraryScreen, type LibraryScreen } from "./use-library-screen.js";

export function LibraryApp(props: {
  readonly onOpen?: ((id: string) => void) | undefined;
  readonly markdownRecent?: readonly MarkdownRecentItem[] | undefined;
  readonly onOpenMarkdown?: ((recentId: string) => void) | undefined;
  readonly onRemoveMarkdownRecent?: ((recentId: string) => void) | undefined;
  readonly onRevealMarkdownRecent?: ((recentId: string) => void) | undefined;
  readonly onMarkdownImportResult?:
    | ((result: ImportResult) => void)
    | undefined;
}): ReactElement {
  const screen = useLibraryScreen(props.onMarkdownImportResult);
  const dragging = useFileDrop(screen.dropFile);
  return (
    <div className="library">
      <LibraryNav view={screen.view} onView={screen.chooseView} />
      <main>
        <header>
          <h1>{screen.view === "recent" ? "最近" : "全部论文"}</h1>
          <button type="button" onClick={screen.openFile}>
            打开文件…
          </button>
        </header>
        <LibraryStatus text={screen.status} />
        <LibraryBody
          screen={screen}
          onOpen={props.onOpen}
          markdownRecent={props.markdownRecent ?? []}
          onOpenMarkdown={props.onOpenMarkdown}
          onRemoveMarkdownRecent={props.onRemoveMarkdownRecent}
          onRevealMarkdownRecent={props.onRevealMarkdownRecent}
        />
        {dragging ? <DropOverlay /> : null}
      </main>
    </div>
  );
}

function LibraryBody(props: {
  readonly screen: LibraryScreen;
  readonly onOpen?: ((id: string) => void) | undefined;
  readonly markdownRecent: readonly MarkdownRecentItem[];
  readonly onOpenMarkdown?: ((recentId: string) => void) | undefined;
  readonly onRemoveMarkdownRecent?: ((recentId: string) => void) | undefined;
  readonly onRevealMarkdownRecent?: ((recentId: string) => void) | undefined;
}): ReactElement | null {
  if (props.screen.busy) {
    return <LibrarySkeleton />;
  }
  if (recentEmpty(props)) {
    if (props.screen.failed) {
      return null;
    }
    return (
      <LibraryEmpty
        view={props.screen.view}
        onAll={() => {
          props.screen.chooseView("all");
        }}
      />
    );
  }
  if (props.screen.view === "recent") {
    return (
      <LibraryRecent
        rows={props.screen.rows}
        sort={props.screen.sort}
        selectedId={props.screen.selectedId}
        markdownRecent={props.markdownRecent}
        onSort={props.screen.chooseSort}
        onSelect={props.screen.selectRow}
        onOpen={props.onOpen}
        onOpenMarkdown={props.onOpenMarkdown}
        onRemoveMarkdownRecent={props.onRemoveMarkdownRecent}
        onRevealMarkdownRecent={props.onRevealMarkdownRecent}
      />
    );
  }
  return (
    <LibraryTable
      rows={props.screen.rows}
      sort={props.screen.sort}
      selectedId={props.screen.selectedId}
      onSort={props.screen.chooseSort}
      onSelect={props.screen.selectRow}
      onOpen={props.onOpen}
    />
  );
}

function recentEmpty(props: {
  readonly screen: LibraryScreen;
  readonly markdownRecent: readonly MarkdownRecentItem[];
}): boolean {
  if (props.screen.rows.length > 0) {
    return false;
  }
  if (props.screen.view !== "recent") {
    return true;
  }
  return props.markdownRecent.length === 0;
}
