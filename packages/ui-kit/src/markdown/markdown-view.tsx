import type { MdBlock, MdDocument, MdInline, MdListItem } from "@oi/contracts";
import { createElement, Fragment } from "react";
import type { ReactElement, ReactNode } from "react";

import { BlockedHtml } from "./blocked-html.js";
import { CodeBlock } from "./code-block.js";
import { MathBlock, MathInline } from "./math.js";
import { FormulaCrop, MdImage } from "./md-image.js";
import { MdLink } from "./md-link.js";
import { MdTable } from "./md-table.js";

export function MarkdownView(props: {
  readonly value: MdDocument | readonly MdBlock[];
  readonly onLink?: ((destination: string) => void) | undefined;
}): ReactElement {
  const blocks = isBlockList(props.value) ? props.value : props.value.blocks;
  return (
    <div data-markdown-view="">
      <Blocks blocks={blocks} onLink={props.onLink} />
    </div>
  );
}

function InlineRuns(props: {
  readonly inlines: readonly MdInline[];
  readonly onLink: ((destination: string) => void) | undefined;
}): ReactElement {
  return (
    <>
      {props.inlines.map((inline, index) => (
        <Fragment key={index}>{inlineNode(inline, props.onLink)}</Fragment>
      ))}
    </>
  );
}

function inlineNode(
  inline: MdInline,
  onLink: ((destination: string) => void) | undefined,
): ReactNode {
  switch (inline.t) {
    case "text":
      return inline.v;
    case "em":
    case "strong":
    case "del":
      return createElement(
        inline.t,
        null,
        <InlineRuns inlines={inline.c} onLink={onLink} />,
      );
    case "code":
      return <code>{inline.v}</code>;
    case "math":
      return <MathInline tex={inline.tex} blocked={inline.blocked} />;
    case "link":
      return (
        <MdLink destination={inline.destination} onLink={onLink}>
          <InlineRuns inlines={inline.c} onLink={onLink} />
        </MdLink>
      );
    case "image":
      return <MdImage image={inline.image} />;
    case "br":
      return <br />;
    case "wikilink":
      return <span data-wikilink="">{inline.alias ?? inline.target}</span>;
    case "footnote_ref":
      return <sup data-footnote-ref="">{inline.identifier}</sup>;
    case "html_blocked":
      return <BlockedHtml raw={inline.raw} />;
    default: {
      const unreachable: never = inline;
      return unreachable;
    }
  }
}

function headingTag(
  level: 1 | 2 | 3 | 4 | 5 | 6,
): "h1" | "h2" | "h3" | "h4" | "h5" | "h6" {
  switch (level) {
    case 1:
      return "h1";
    case 2:
      return "h2";
    case 3:
      return "h3";
    case 4:
      return "h4";
    case 5:
      return "h5";
    case 6:
      return "h6";
  }
}

function isBlockList(
  value: MdDocument | readonly MdBlock[],
): value is readonly MdBlock[] {
  return Array.isArray(value);
}

function Blocks(props: {
  readonly blocks: readonly MdBlock[];
  readonly onLink: ((destination: string) => void) | undefined;
}): ReactElement {
  return (
    <>
      {props.blocks.map((block, index) => (
        <BlockNode key={index} block={block} onLink={props.onLink} />
      ))}
    </>
  );
}

function BlockNode(props: {
  readonly block: MdBlock;
  readonly onLink: ((destination: string) => void) | undefined;
}): ReactElement {
  const block = props.block;
  const onLink = props.onLink;
  switch (block.t) {
    case "heading":
      return createElement(
        headingTag(block.level),
        { id: block.id },
        <InlineRuns inlines={block.inline} onLink={onLink} />,
      );
    case "paragraph":
      return (
        <p>
          <InlineRuns inlines={block.inline} onLink={onLink} />
        </p>
      );
    case "list":
      return <ListBlock block={block} onLink={onLink} />;
    case "quote":
      return (
        <blockquote>
          {block.callout === undefined ? null : <p>{block.callout}</p>}
          <Blocks blocks={block.blocks} onLink={onLink} />
        </blockquote>
      );
    case "code":
      return <CodeBlock lang={block.lang} code={block.code} />;
    case "math":
      return <MathBlock tex={block.tex} blocked={block.blocked} />;
    case "table":
      return (
        <MdTable
          align={block.align}
          head={block.head.map((cell) => (
            <InlineRuns inlines={cell} onLink={onLink} />
          ))}
          rows={block.rows.map((row) =>
            row.map((cell) => <InlineRuns inlines={cell} onLink={onLink} />),
          )}
        />
      );
    case "image":
      return <MdImage image={block.image} />;
    case "hr":
      return <hr />;
    case "html_blocked":
      return <BlockedHtml raw={block.raw} />;
    case "footnote_def":
      return (
        <section data-footnote-def={block.identifier}>
          <Blocks blocks={block.blocks} onLink={onLink} />
        </section>
      );
    case "formula_crop":
      return <FormulaCrop crop={block.crop} />;
    default: {
      const unreachable: never = block;
      return unreachable;
    }
  }
}

function ListBlock(props: {
  readonly block: Extract<MdBlock, { t: "list" }>;
  readonly onLink: ((destination: string) => void) | undefined;
}): ReactElement {
  const items = props.block.items.map((item, index) => (
    <ListItem key={index} item={item} onLink={props.onLink} />
  ));
  if (props.block.ordered) {
    return props.block.start === undefined ? (
      <ol>{items}</ol>
    ) : (
      <ol start={props.block.start}>{items}</ol>
    );
  }
  return <ul>{items}</ul>;
}

function ListItem(props: {
  readonly item: MdListItem;
  readonly onLink: ((destination: string) => void) | undefined;
}): ReactElement {
  return (
    <li>
      {props.item.checked === undefined ? null : (
        <input
          type="checkbox"
          checked={props.item.checked}
          disabled
          onChange={() => undefined}
        />
      )}
      <Blocks blocks={props.item.blocks} onLink={props.onLink} />
    </li>
  );
}
