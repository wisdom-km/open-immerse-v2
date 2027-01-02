import type { MdDocument } from "@oi/contracts";
import { MarkdownView } from "@oi/ui-kit";
import { memo, type ReactElement } from "react";

const ClosedBlock = memo(function ClosedBlock(props: {
  readonly document: MdDocument;
}): ReactElement {
  return <MarkdownView value={props.document} />;
});

export function AskAnswer(props: {
  readonly closedDocuments: readonly MdDocument[];
  readonly unclosedTail: string;
}): ReactElement {
  return (
    <div className="oi-qa-answer">
      {props.closedDocuments.map((document, index) => (
        <ClosedBlock
          key={`${String(index)}:${document.revision}`}
          document={document}
        />
      ))}
      {props.unclosedTail.length > 0 ? (
        <pre className="oi-qa-unclosed">{props.unclosedTail}</pre>
      ) : null}
    </div>
  );
}
