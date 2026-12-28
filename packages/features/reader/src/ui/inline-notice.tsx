import type { MouseEvent, ReactElement } from "react";

import { NOTICE_DISMISS } from "./translation-copy.js";

export function InlineNotice(props: {
  readonly text: string;
  readonly settings?: boolean;
  readonly onOpenSettings?: (() => void) | undefined;
  readonly onDismiss: () => void;
}): ReactElement | null {
  if (props.text === "") {
    return null;
  }
  return (
    <div className="oi-reader-notice" role="status">
      <p>{props.text}</p>
      {props.settings === true && props.onOpenSettings !== undefined ? (
        <a
          href="#oi-open-settings"
          data-open-settings=""
          onClick={(event: MouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            props.onOpenSettings?.();
          }}
        >
          去设置
        </a>
      ) : null}
      <button type="button" onClick={props.onDismiss}>
        {NOTICE_DISMISS}
      </button>
    </div>
  );
}
