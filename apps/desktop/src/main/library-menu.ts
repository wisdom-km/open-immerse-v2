export const openFileEvent = "oi-open-file";
export const returnLibraryEvent = "oi-return-library";
export const openSettingsEvent = "oi-open-settings";
export const viewOriginalEvent = "oi-view-original";
export const viewBilingualEvent = "oi-view-bilingual";
export const viewTranslationEvent = "oi-view-translation";
export const viewTermsEvent = "oi-view-terms";
export const viewNotesEvent = "oi-view-notes";
export const viewQaEvent = "oi-view-qa";
export const exportNotesEvent = "oi-export-notes";

export type MenuItemSpec = {
  readonly label: string;
  readonly event: string;
  readonly accelerator?: string;
};

const settingsItem: MenuItemSpec = {
  label: "设置…",
  accelerator: "CmdOrCtrl+,",
  event: openSettingsEvent,
};

export const fileMenu: {
  readonly label: string;
  readonly items: readonly MenuItemSpec[];
} = {
  label: "文件",
  items: [
    { label: "打开…", accelerator: "CmdOrCtrl+O", event: openFileEvent },
    { label: "返回文献库", event: returnLibraryEvent },
    { label: "导出笔记…", event: exportNotesEvent },
    settingsItem,
  ],
};

export const darwinFileMenu: {
  readonly label: string;
  readonly items: readonly MenuItemSpec[];
} = {
  label: "文件",
  items: [
    { label: "打开…", accelerator: "CmdOrCtrl+O", event: openFileEvent },
    { label: "返回文献库", event: returnLibraryEvent },
    { label: "导出笔记…", event: exportNotesEvent },
  ],
};

const viewActions = [
  ["后退", "oi-history-back", "Cmd+[", "Alt+Left"],
  ["前进", "oi-history-forward", "Cmd+]", "Alt+Right"],
  ["转到页码…", "oi-go-to-page", "Alt+Cmd+G", "Ctrl+G"],
  ["原文", viewOriginalEvent, "Cmd+1", "Ctrl+1"],
  ["对照", viewBilingualEvent, "Cmd+2", "Ctrl+2"],
  ["译文", viewTranslationEvent, "Cmd+3", "Ctrl+3"],
  ["放大", "oi-zoom-in", "Cmd+=", "Ctrl+="],
  ["缩小", "oi-zoom-out", "Cmd+-", "Ctrl+-"],
  ["实际大小", "oi-zoom-actual", "Cmd+0", "Ctrl+0"],
  ["适合宽度", "oi-zoom-fit-width", "Alt+Cmd+0", "Ctrl+Alt+0"],
] as const;

const termsItem: MenuItemSpec = {
  label: "术语",
  event: viewTermsEvent,
};

const notesItem: MenuItemSpec = {
  label: "笔记",
  event: viewNotesEvent,
};

const qaItem: MenuItemSpec = {
  label: "问答",
  event: viewQaEvent,
};

export type ShellMenuEntry =
  | {
      readonly role: "appMenu";
      readonly items: readonly MenuItemSpec[];
    }
  | { readonly role: "editMenu" | "windowMenu" }
  | {
      readonly label: string;
      readonly items: readonly MenuItemSpec[];
    };

export function applicationMenuTemplate(
  platform: string,
): readonly ShellMenuEntry[] {
  const edit = { role: "editMenu" } as const;
  const windowMenu = { role: "windowMenu" } as const;
  const view = viewMenu(platform);
  if (platform === "darwin") {
    return [
      { role: "appMenu", items: [settingsItem] },
      darwinFileMenu,
      view,
      edit,
      windowMenu,
    ];
  }
  return [fileMenu, view, edit, windowMenu];
}

export function openFileScript(): string {
  return menuScript(openFileEvent);
}

export function returnLibraryScript(): string {
  return menuScript(returnLibraryEvent);
}

export function scriptForMenuEvent(eventName: string): string | undefined {
  if (!knownEvent(eventName)) {
    return undefined;
  }
  return menuScript(eventName);
}

function viewMenu(platform: string): {
  readonly label: string;
  readonly items: readonly MenuItemSpec[];
} {
  const mac = platform === "darwin";
  return {
    label: mac ? "显示" : "视图(&V)",
    items: [
      ...viewActions.map(([label, event, macKey, winKey]) => ({
        label,
        event,
        accelerator: mac ? macKey : winKey,
      })),
      notesItem,
      qaItem,
      termsItem,
    ],
  };
}

function knownEvent(eventName: string): boolean {
  if (fileMenu.items.some((item) => item.event === eventName)) {
    return true;
  }
  if (
    eventName === viewTermsEvent ||
    eventName === viewNotesEvent ||
    eventName === viewQaEvent
  ) {
    return true;
  }
  return viewActions.some((item) => item[1] === eventName);
}

function menuScript(eventName: string): string {
  return `window.dispatchEvent(new Event(${JSON.stringify(eventName)}))`;
}
