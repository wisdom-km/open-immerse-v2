import type { CSSProperties, ReactElement, ReactNode, RefObject } from "react";

import { ReaderSidebarSlot } from "./reader-sidebar-slot.js";
import {
  sidebarIsNarrow,
  useReaderAvailableWidth,
} from "./use-reader-available-width.js";

export function ReaderStage(props: {
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly sidebarEnabled: boolean;
  readonly sidebarOpen: boolean;
  readonly sidebarContent: ReactNode;
  readonly onCloseSidebar: () => void;
  readonly toggleRef: RefObject<HTMLButtonElement | null>;
  readonly children: ReactNode;
}): ReactElement {
  const width = useReaderAvailableWidth(props.rootRef);
  const overlay = props.sidebarEnabled && sidebarIsNarrow(width);
  return (
    <div className="oi-reader-stage" style={stageStyle}>
      <div className="oi-reader-stage-main" style={mainStyle}>
        {props.children}
      </div>
      {props.sidebarEnabled ? (
        <ReaderSidebarSlot
          open={props.sidebarOpen}
          overlay={overlay}
          content={props.sidebarContent}
          onClose={props.onCloseSidebar}
          toggleRef={props.toggleRef}
        />
      ) : null}
    </div>
  );
}

const stageStyle: CSSProperties = {
  position: "relative",
  display: "flex",
  flex: 1,
  minWidth: 0,
  minHeight: 0,
};

const mainStyle: CSSProperties = {
  display: "flex",
  flex: 1,
  flexDirection: "column",
  minWidth: 0,
  minHeight: 0,
};
