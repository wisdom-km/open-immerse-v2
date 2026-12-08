import { KATEX_SAFE_OPTIONS } from "@oi/contracts";
import type { MdMathBlocked } from "@oi/contracts";
import katex from "katex";
import type { KatexOptions } from "katex";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

export function MathInline(props: {
  readonly tex: string;
  readonly blocked?: MdMathBlocked | undefined;
}): ReactElement {
  return (
    <MathView tex={props.tex} blocked={props.blocked} displayMode={false} />
  );
}

export function MathBlock(props: {
  readonly tex: string;
  readonly blocked?: MdMathBlocked | undefined;
}): ReactElement {
  return (
    <MathView tex={props.tex} blocked={props.blocked} displayMode={true} />
  );
}

function MathView(props: {
  readonly tex: string;
  readonly blocked: MdMathBlocked | undefined;
  readonly displayMode: boolean;
}): ReactElement {
  if (props.blocked !== undefined) {
    return <MathError tex={props.tex} />;
  }
  return (
    <MathLive
      key={props.displayMode ? `block:${props.tex}` : `inline:${props.tex}`}
      tex={props.tex}
      displayMode={props.displayMode}
    />
  );
}

function MathLive(props: {
  readonly tex: string;
  readonly displayMode: boolean;
}): ReactElement {
  const host = useRef<HTMLSpanElement>(null);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    const node = host.current;
    if (node === null) {
      return;
    }
    node.replaceChildren();
    try {
      katex.render(props.tex, node, katexOptions(props.displayMode));
    } catch {
      setFailed(true);
      return;
    }
    if (hasKatexErrorColor(node)) {
      node.replaceChildren();
      setFailed(true);
    }
  }, [props.displayMode, props.tex]);
  if (failed) {
    return <MathError tex={props.tex} />;
  }
  return (
    <span
      ref={host}
      data-math=""
      data-display={props.displayMode ? "block" : "inline"}
    />
  );
}

function MathError(props: { readonly tex: string }): ReactElement {
  return (
    <span
      data-math-error=""
      style={{ background: "var(--oi-reader-math-error-bg)" }}
    >
      {props.tex}
    </span>
  );
}

function katexOptions(displayMode: boolean): KatexOptions {
  if (!displayMode) {
    return KATEX_SAFE_OPTIONS;
  }
  return { ...KATEX_SAFE_OPTIONS, displayMode: true };
}

function hasKatexErrorColor(node: HTMLElement): boolean {
  const markup = node.innerHTML.toLowerCase();
  return markup.includes("#cc0000") || markup.includes("katex-error");
}
