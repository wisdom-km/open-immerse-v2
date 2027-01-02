import type { ReactElement } from "react";

export function NotesStatus(props: {
  readonly text: string;
}): ReactElement | null {
  if (props.text.length === 0) {
    return null;
  }
  return (
    <p className="oi-notes-status" role="status">
      {props.text}
    </p>
  );
}
