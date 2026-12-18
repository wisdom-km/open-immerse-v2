import { expect, it, vi } from "vitest";

import { createMarkdownFileEvents } from "../src/main/markdown-events.js";

const sent = vi.hoisted(() => ({
  calls: [] as Array<{
    readonly id: number;
    readonly channel: string;
    readonly payload: unknown;
  }>,
  windows: [] as Array<{
    readonly destroyed: boolean;
    readonly webContents: {
      readonly id: number;
      send(channel: string, payload: unknown): void;
      isDestroyed(): boolean;
    };
    isDestroyed(): boolean;
  }>,
}));

vi.mock("electron", () => {
  return {
    BrowserWindow: {
      getAllWindows() {
        return sent.windows;
      },
    },
  };
});

it("sends a path-free file event to the opening window", () => {
  sent.calls = [];
  sent.windows = [fakeWindow(11, false), fakeWindow(22, false)];
  const events = createMarkdownFileEvents();
  events.remember("file-a", 11);
  events.publish({
    fileId: "file-a",
    change: "modified",
    revision: "rev-2",
  });
  expect(sent.calls).toEqual([
    {
      id: 11,
      channel: "markdown.onFileEvent",
      payload: { fileId: "file-a", change: "modified", revision: "rev-2" },
    },
  ]);
  expect(JSON.stringify(sent.calls)).not.toContain("/");
  expect(JSON.stringify(sent.calls)).not.toContain("\\");
});

it("drops a file event when the opening window is gone", () => {
  sent.calls = [];
  sent.windows = [fakeWindow(11, true)];
  const events = createMarkdownFileEvents();
  events.remember("file-a", 11);
  events.publish({ fileId: "file-a", change: "deleted" });
  expect(sent.calls).toEqual([]);
});

it("drops a file event after the open session is forgotten", () => {
  sent.calls = [];
  sent.windows = [fakeWindow(11, false)];
  const events = createMarkdownFileEvents();
  events.remember("file-a", 11);
  events.forget("file-a");
  events.publish({ fileId: "file-a", change: "renamed" });
  expect(sent.calls).toEqual([]);
});

function fakeWindow(
  id: number,
  destroyed: boolean,
): (typeof sent.windows)[number] {
  return {
    destroyed,
    isDestroyed() {
      return destroyed;
    },
    webContents: {
      id,
      isDestroyed() {
        return destroyed;
      },
      send(channel: string, payload: unknown) {
        sent.calls.push({ id, channel, payload });
      },
    },
  };
}
