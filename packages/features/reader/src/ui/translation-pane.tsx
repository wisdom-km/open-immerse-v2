import type { ReactElement } from "react";

import { InlineNotice } from "./inline-notice.js";
import type { ReaderSelection } from "./reader-selection.js";
import { TranslationBlock } from "./translation-block.js";
import { noticeAllowsSettings, noticeForCode } from "./translation-copy.js";
import type { TranslationSession } from "./use-translation-session.js";
import { ViewModeEmpty } from "./view-mode-empty.js";

export function TranslationPane(props: {
  readonly session: TranslationSession;
  readonly degrade: string;
  readonly onOriginal: () => void;
  readonly onOpenSettings?: (() => void) | undefined;
  readonly onWriteNote?: ((selection: ReaderSelection) => void) | undefined;
}): ReactElement {
  if (!props.session.active) {
    return (
      <ViewModeEmpty
        degrade={props.degrade}
        onOpenSettings={props.onOpenSettings}
        onOriginal={props.onOriginal}
      />
    );
  }
  const showEmpty =
    props.session.blocks.length === 0 &&
    !props.session.readFailed &&
    props.session.progress === undefined;
  return (
    <div className="oi-reader-translation">
      <InlineNotice
        text={noticeText(props.session, props.degrade)}
        settings={noticeAllowsSettings(props.session.noticeCode)}
        onOpenSettings={props.onOpenSettings}
        onDismiss={props.session.dismissNotice}
      />
      {showEmpty ? (
        <ViewModeEmpty
          degrade={props.degrade}
          onOpenSettings={props.onOpenSettings}
          onOriginal={props.onOriginal}
        />
      ) : (
        <div className="oi-reader-translation-list">
          {props.session.blocks.map((block) => (
            <TranslationBlock
              key={block.latest.sourceBlockId}
              block={block}
              busy={props.session.busyIds.has(block.latest.sourceBlockId)}
              onRetranslate={props.session.retranslate}
              onWriteNote={props.onWriteNote}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function noticeText(session: TranslationSession, degrade: string): string {
  if (session.noticeCode !== "") {
    return noticeForCode(session.noticeCode);
  }
  if (session.readFailed) {
    return noticeForCode("handler_threw");
  }
  if (degrade !== "" && session.blocks.length === 0) {
    return "";
  }
  return "";
}
