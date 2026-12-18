import type { MdHeading } from "@oi/contracts";
import type { ReactElement } from "react";

import { OUTLINE_LABEL } from "./markdown-copy.js";

export function MarkdownOutline(props: {
  readonly outline: readonly MdHeading[];
}): ReactElement {
  return (
    <nav className="oi-md-reader-outline" aria-label={OUTLINE_LABEL}>
      <ul>
        {props.outline.map((heading) => (
          <li key={heading.id}>
            <button
              type="button"
              onClick={() => {
                scrollToHeading(heading.id);
              }}
            >
              {heading.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function scrollToHeading(id: string): void {
  const target = document.getElementById(id);
  target?.scrollIntoView();
}
