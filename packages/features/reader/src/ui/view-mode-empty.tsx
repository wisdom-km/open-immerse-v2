import type { MouseEvent, ReactElement } from "react";

import {
  VIEW_EMPTY_COPY,
  VIEW_ORIGINAL_LINK_MAC,
  VIEW_ORIGINAL_LINK_WIN,
} from "./copy.js";

export function ViewModeEmpty(props: {
  readonly onOriginal: () => void;
  readonly degrade?: string;
}): ReactElement {
  const mac = /Mac/.test(navigator.userAgent);
  const degrade = props.degrade ?? "";
  return (
    <div className="oi-reader-view-empty" style={{ textAlign: "center" }}>
      <p data-slot="view-mode-empty-copy">{VIEW_EMPTY_COPY}</p>
      <p
        data-slot="view-mode-empty-degrade"
        role={degrade === "" ? undefined : "status"}
      >
        {degrade}
      </p>
      <a
        href="#oi-reader-view-original"
        data-view-mode-return=""
        onClick={(event: MouseEvent<HTMLAnchorElement>) => {
          event.preventDefault();
          props.onOriginal();
        }}
      >
        {mac ? VIEW_ORIGINAL_LINK_MAC : VIEW_ORIGINAL_LINK_WIN}
      </a>
    </div>
  );
}
