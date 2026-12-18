import type { ReactElement, ReactNode } from "react";

export function MdLink(props: {
  readonly destination: string;
  readonly onLink?: ((destination: string) => void) | undefined;
  readonly children: ReactNode;
}): ReactElement {
  if (props.onLink === undefined) {
    return <span data-md-link="">{props.children}</span>;
  }
  const onLink = props.onLink;
  return (
    <button
      type="button"
      data-md-link=""
      onClick={() => {
        onLink(props.destination);
      }}
    >
      {props.children}
    </button>
  );
}
