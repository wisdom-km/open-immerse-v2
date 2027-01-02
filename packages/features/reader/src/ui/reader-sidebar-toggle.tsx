import type { ReactElement, Ref } from "react";

import { SIDEBAR_TOGGLE_LABEL } from "./copy.js";

export function ReaderSidebarToggle(props: {
  readonly open: boolean;
  readonly label?: string | undefined;
  readonly onToggle: () => void;
  readonly buttonRef?: Ref<HTMLButtonElement> | undefined;
}): ReactElement {
  const label = props.label ?? SIDEBAR_TOGGLE_LABEL;
  return (
    <button
      ref={props.buttonRef}
      type="button"
      className="oi-reader-sidebar-toggle"
      aria-pressed={props.open}
      onClick={props.onToggle}
    >
      {label}
    </button>
  );
}
