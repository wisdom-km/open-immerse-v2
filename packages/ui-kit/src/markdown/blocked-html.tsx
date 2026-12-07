import type { ReactElement } from "react";

export function BlockedHtml(props: { readonly raw: string }): ReactElement {
  return (
    <span data-html-blocked="">
      <span data-html-blocked-mark="">已屏蔽 HTML</span>
      <span data-html-blocked-raw="">{props.raw}</span>
    </span>
  );
}
