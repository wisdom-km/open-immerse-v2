import type { Citation, LocatedCitation } from "@oi/contracts";
import type { ReactElement } from "react";

import { jumpCitationLabel, QA_UNVERIFIED } from "./copy.js";

export function AskCitations(props: {
  readonly citations: readonly Citation[];
  readonly onJumpToCitation: (citation: Citation) => void;
}): ReactElement | null {
  if (props.citations.length === 0) {
    return null;
  }
  return (
    <ul className="oi-qa-citations">
      {props.citations.map((citation) => (
        <li key={citation.id}>
          {citation.status === "located" ? (
            <LocatedJump
              citation={citation}
              onJumpToCitation={props.onJumpToCitation}
            />
          ) : (
            <span className="oi-qa-unverified">{QA_UNVERIFIED}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function LocatedJump(props: {
  readonly citation: LocatedCitation;
  readonly onJumpToCitation: (citation: Citation) => void;
}): ReactElement {
  const label = jumpCitationLabel(props.citation.page, props.citation.excerpt);
  return (
    <button
      type="button"
      className="oi-qa-cite"
      aria-label={label}
      onClick={() => {
        props.onJumpToCitation(props.citation);
      }}
    >
      {label}
    </button>
  );
}
