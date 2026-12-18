import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";

import type { MarkdownRecentItem } from "./screen-model.js";

export function MarkdownRecentList(props: {
  readonly items: readonly MarkdownRecentItem[];
  readonly onOpen?: ((recentId: string) => void) | undefined;
  readonly onRemove?: ((recentId: string) => void) | undefined;
  readonly onReveal?: ((recentId: string) => void) | undefined;
}): ReactElement {
  return (
    <ul>
      {props.items.map((item) => (
        <MarkdownRecentRow
          key={item.recentId}
          item={item}
          onOpen={props.onOpen}
          onRemove={props.onRemove}
          onReveal={props.onReveal}
        />
      ))}
    </ul>
  );
}

function MarkdownRecentRow(props: {
  readonly item: MarkdownRecentItem;
  readonly onOpen?: ((recentId: string) => void) | undefined;
  readonly onRemove?: ((recentId: string) => void) | undefined;
  readonly onReveal?: ((recentId: string) => void) | undefined;
}): ReactElement {
  return (
    <li
      tabIndex={0}
      data-missing={props.item.missing ? "" : undefined}
      onClick={() => {
        props.onOpen?.(props.item.recentId);
      }}
      onKeyDown={(event) => {
        openOnEnter(event, props.item.recentId, props.onOpen);
      }}
    >
      <MarkdownRecentIcon />
      <span>{props.item.fileName}</span>
      {props.item.missing ? <span>找不到文件</span> : null}
      <MarkdownRecentMenu
        recentId={props.item.recentId}
        onOpen={props.onOpen}
        onRemove={props.onRemove}
        onReveal={props.onReveal}
      />
    </li>
  );
}

function MarkdownRecentMenu(props: {
  readonly recentId: string;
  readonly onOpen?: ((recentId: string) => void) | undefined;
  readonly onRemove?: ((recentId: string) => void) | undefined;
  readonly onReveal?: ((recentId: string) => void) | undefined;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) {
      return;
    }
    const first = menuRef.current?.querySelector("button");
    first?.focus();
  }, [open]);
  return (
    <div>
      <button
        type="button"
        ref={buttonRef}
        aria-label="更多操作"
        title="更多操作"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
      >
        ⋯
      </button>
      {open ? (
        <div
          role="menu"
          ref={menuRef}
          onClick={(event) => {
            event.stopPropagation();
          }}
          onKeyDown={(event) => {
            closeOnEscape(event, buttonRef.current, setOpen);
          }}
        >
          <MenuItem
            label="打开"
            onPick={() => {
              props.onOpen?.(props.recentId);
              closeMenu(buttonRef.current, setOpen);
            }}
          />
          <MenuItem
            label="从列表移除"
            onPick={() => {
              props.onRemove?.(props.recentId);
              closeMenu(buttonRef.current, setOpen);
            }}
          />
          <MenuItem
            label="在文件管理器中显示"
            onPick={() => {
              props.onReveal?.(props.recentId);
              closeMenu(buttonRef.current, setOpen);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function MenuItem(props: {
  readonly label: string;
  readonly onPick: () => void;
}): ReactElement {
  return (
    <button type="button" role="menuitem" onClick={props.onPick}>
      {props.label}
    </button>
  );
}

function MarkdownRecentIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      focusable="false"
    >
      <path
        d="M3.5 2.5h9v11h-9z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M5.2 10.2V5.8L8 8.4l2.8-2.6v4.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function openOnEnter(
  event: KeyboardEvent<HTMLLIElement>,
  recentId: string,
  onOpen: ((recentId: string) => void) | undefined,
): void {
  if (event.key !== "Enter" || event.target !== event.currentTarget) {
    return;
  }
  onOpen?.(recentId);
}

function closeMenu(
  button: HTMLButtonElement | null,
  setOpen: (open: boolean) => void,
): void {
  setOpen(false);
  button?.focus();
}

function closeOnEscape(
  event: KeyboardEvent<HTMLDivElement>,
  button: HTMLButtonElement | null,
  setOpen: (open: boolean) => void,
): void {
  if (event.key !== "Escape") {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  closeMenu(button, setOpen);
}
