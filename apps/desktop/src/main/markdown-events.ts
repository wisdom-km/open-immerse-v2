import { BrowserWindow } from "electron";

export type MarkdownFileEvent = {
  readonly fileId: string;
  readonly change: "modified" | "deleted" | "renamed";
  readonly revision?: string;
};

export type MarkdownFileEvents = {
  readonly remember: (fileId: string, senderWebContentsId: number) => void;
  readonly forget: (fileId: string) => void;
  readonly publish: (event: MarkdownFileEvent) => void;
};

const FILE_EVENT_CHANNEL = "markdown.onFileEvent";

export function createMarkdownFileEvents(): MarkdownFileEvents {
  const windows = new Map<string, number>();
  return {
    remember(fileId, senderWebContentsId) {
      windows.set(fileId, senderWebContentsId);
    },
    forget(fileId) {
      windows.delete(fileId);
    },
    publish(event) {
      const senderId = windows.get(event.fileId);
      if (senderId === undefined) {
        return;
      }
      sendToWindow(senderId, publicEvent(event));
    },
  };
}

function publicEvent(event: MarkdownFileEvent): MarkdownFileEvent {
  if (event.revision === undefined) {
    return { fileId: event.fileId, change: event.change };
  }
  return {
    fileId: event.fileId,
    change: event.change,
    revision: event.revision,
  };
}

function sendToWindow(senderId: number, payload: MarkdownFileEvent): void {
  const win = windowFor(senderId);
  if (win === undefined) {
    return;
  }
  win.webContents.send(FILE_EVENT_CHANNEL, payload);
}

function windowFor(senderId: number): BrowserWindow | undefined {
  let windows: readonly BrowserWindow[];
  try {
    windows = BrowserWindow.getAllWindows();
  } catch {
    return undefined;
  }
  for (const win of windows) {
    if (!windowIsLive(win)) {
      continue;
    }
    if (win.webContents.id === senderId) {
      return win;
    }
  }
  return undefined;
}

function windowIsLive(win: BrowserWindow): boolean {
  if (typeof win.isDestroyed === "function") {
    try {
      if (win.isDestroyed()) {
        return false;
      }
    } catch {
      return false;
    }
  }
  const contents = win.webContents as {
    readonly isDestroyed?: () => boolean;
  };
  if (typeof contents.isDestroyed !== "function") {
    return true;
  }
  try {
    return !contents.isDestroyed();
  } catch {
    return false;
  }
}
