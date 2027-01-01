import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";

const FOCUSABLE = "button, input, select, textarea";

function cycleFocus(
  dialog: HTMLDialogElement,
  event: KeyboardEvent<HTMLDialogElement>,
): void {
  if (event.key !== "Tab") {
    return;
  }
  const nodes = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (node) => !node.hasAttribute("disabled"),
  );
  if (nodes.length === 0) {
    return;
  }
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (first === undefined || last === undefined) {
    return;
  }
  const active = dialog.ownerDocument.activeElement;
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
    return;
  }
  if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

export function NativeDialog(props: {
  readonly labelledBy: string;
  readonly onCancel: () => void;
  readonly children: ReactNode;
}): ReactElement {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (node === null) {
      return;
    }
    if (typeof node.showModal === "function") {
      if (!node.open) {
        node.showModal();
      }
    } else {
      node.setAttribute("open", "");
    }
    return () => {
      if (typeof node.close === "function" && node.open) {
        node.close();
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={props.labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        props.onCancel();
      }}
      onKeyDown={(event) => {
        const node = ref.current;
        if (node !== null) {
          cycleFocus(node, event);
        }
      }}
    >
      {props.children}
    </dialog>
  );
}
