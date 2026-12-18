import type { ReactElement } from "react";

import {
  BACK_LABEL,
  EMPTY_FILE,
  FILE_MISSING_BANNER,
  RELOADED_HINT,
  TRUNCATED_HINT,
} from "./markdown-copy.js";
import {
  markdownOpenErrorCopy,
  type MarkdownOpenErrorCode,
} from "./markdown-open-error-copy.js";

export function MarkdownSkeleton(): ReactElement {
  return (
    <div className="oi-md-reader-skeleton" aria-busy="true">
      <div className="oi-md-reader-skeleton-line" />
      <div className="oi-md-reader-skeleton-line" />
      <div className="oi-md-reader-skeleton-line" />
    </div>
  );
}

export function MarkdownEmpty(): ReactElement {
  return <p className="oi-md-reader-empty">{EMPTY_FILE}</p>;
}

export function MarkdownOpenError(props: {
  readonly code: MarkdownOpenErrorCode;
  readonly onBack: () => void;
}): ReactElement {
  return (
    <div className="oi-md-reader-error">
      <p>{markdownOpenErrorCopy(props.code)}</p>
      <button type="button" onClick={props.onBack}>
        {BACK_LABEL}
      </button>
    </div>
  );
}

export function MarkdownTruncatedHint(props: {
  readonly truncated: boolean;
}): ReactElement | null {
  if (!props.truncated) {
    return null;
  }
  return <p className="oi-md-reader-truncated">{TRUNCATED_HINT}</p>;
}

export function MarkdownReloadedHint(props: {
  readonly reloaded: boolean;
}): ReactElement | null {
  if (!props.reloaded) {
    return null;
  }
  return (
    <p className="oi-md-reader-reloaded" role="status">
      {RELOADED_HINT}
    </p>
  );
}

export function MarkdownMissingBanner(props: {
  readonly fileMissing: boolean;
}): ReactElement | null {
  if (!props.fileMissing) {
    return null;
  }
  return (
    <p className="oi-md-reader-missing" role="status">
      {FILE_MISSING_BANNER}
    </p>
  );
}
