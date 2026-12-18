import type { ReactElement } from "react";

/** v2 只读：空槽，不渲染编辑入口。 */
export function EditorSlot(): ReactElement {
  return <div data-editor-slot="" hidden />;
}
