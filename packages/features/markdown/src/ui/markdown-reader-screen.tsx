import { useCallback, useRef, useState, type ReactElement } from "react";

import { ExternalLinkDialog } from "./external-link-dialog.js";
import { MarkdownBody } from "./markdown-body.js";
import { MarkdownOutline } from "./markdown-outline.js";
import type {
  MarkdownReaderScreenProps,
  MarkdownReaderView,
} from "./markdown-reader-view.js";
import {
  MarkdownMissingBanner,
  MarkdownOpenError,
  MarkdownReloadedHint,
  MarkdownSkeleton,
  MarkdownTruncatedHint,
} from "./markdown-status.js";
import { MarkdownTopBar } from "./markdown-top-bar.js";
import { resolveLink } from "./resolve-link.js";

export function MarkdownReaderScreen(
  props: MarkdownReaderScreenProps,
): ReactElement {
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [pendingUrl, setPendingUrl] = useState<string | undefined>(undefined);
  const triggerRef = useRef<HTMLElement | null>(null);
  const view = props.view;

  const closeDialog = useCallback(() => {
    setPendingUrl(undefined);
    restoreFocus(triggerRef.current);
  }, []);

  const onLink = useCallback(
    (destination: string) => {
      if (view.kind !== "ready") {
        return;
      }
      const resolved = resolveLink(destination, view.links);
      if (resolved?.kind === "external") {
        setPendingUrl(resolved.url);
      }
    },
    [view],
  );

  return (
    <div className="oi-md-reader">
      <MarkdownTopBar
        fileName={fileNameOf(view)}
        outlineOpen={outlineOpen}
        onBack={props.onBack}
        onToggleOutline={() => {
          setOutlineOpen((open) => !open);
        }}
        onRevealInFolder={props.onRevealInFolder}
      />
      {view.kind === "ready" ? (
        <MarkdownMissingBanner fileMissing={view.fileMissing} />
      ) : null}
      <div className="oi-md-reader-stage">
        <MarkdownStage
          view={view}
          outlineOpen={outlineOpen}
          onBack={props.onBack}
          onLink={onLink}
          onCaptureTrigger={(target) => {
            triggerRef.current = asHtmlElement(target);
          }}
        />
      </div>
      {pendingUrl === undefined ? null : (
        <ExternalLinkDialog
          url={pendingUrl}
          onCancel={closeDialog}
          onConfirm={() => {
            props.onOpenExternal(pendingUrl);
            closeDialog();
          }}
        />
      )}
    </div>
  );
}

function MarkdownStage(props: {
  readonly view: MarkdownReaderView;
  readonly outlineOpen: boolean;
  readonly onBack: () => void;
  readonly onLink: (destination: string) => void;
  readonly onCaptureTrigger: (target: EventTarget | null) => void;
}): ReactElement {
  const view = props.view;
  if (view.kind === "loading") {
    return <MarkdownSkeleton />;
  }
  if (view.kind === "error") {
    return <MarkdownOpenError code={view.code} onBack={props.onBack} />;
  }
  return (
    <>
      <div className="oi-md-reader-article">
        <MarkdownTruncatedHint truncated={view.truncated} />
        <MarkdownReloadedHint reloaded={view.reloaded} />
        <MarkdownBody
          blocks={view.doc.blocks}
          empty={view.doc.blockCount === 0}
          onLink={props.onLink}
          onCaptureTrigger={props.onCaptureTrigger}
        />
      </div>
      {props.outlineOpen ? (
        <MarkdownOutline outline={view.doc.outline} />
      ) : null}
    </>
  );
}

function fileNameOf(view: MarkdownReaderView): string {
  return view.kind === "ready" ? view.fileName : "";
}

function asHtmlElement(target: EventTarget | null): HTMLElement | null {
  return target instanceof HTMLElement ? target : null;
}

function restoreFocus(target: HTMLElement | null): void {
  if (target === null) {
    return;
  }
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) {
    target.tabIndex = -1;
  }
  target.focus();
}
