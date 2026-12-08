import type { MdTableAlign } from "@oi/contracts";
import type { CSSProperties, ReactElement, ReactNode } from "react";

export function MdTable(props: {
  readonly align: readonly MdTableAlign[];
  readonly head: readonly ReactNode[];
  readonly rows: readonly (readonly ReactNode[])[];
}): ReactElement {
  return (
    <table>
      <thead>
        <tr>
          {props.head.map((cell, index) => (
            <th key={index} style={alignStyle(props.align[index])}>
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.rows.map((row, rowIndex) => (
          <tr key={rowIndex}>
            {row.map((cell, index) => (
              <td key={index} style={alignStyle(props.align[index])}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function alignStyle(
  align: MdTableAlign | undefined,
): CSSProperties | undefined {
  if (align === "l") {
    return { textAlign: "left" };
  }
  if (align === "c") {
    return { textAlign: "center" };
  }
  if (align === "r") {
    return { textAlign: "right" };
  }
  return undefined;
}
