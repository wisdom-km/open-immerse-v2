import type { ReactElement } from "react";

export function CodeBlock(props: {
  readonly lang: string | null;
  readonly code: string;
}): ReactElement {
  if (props.lang === null) {
    return (
      <pre>
        <code>{props.code}</code>
      </pre>
    );
  }
  return (
    <pre>
      <code data-lang={props.lang}>{props.code}</code>
    </pre>
  );
}
