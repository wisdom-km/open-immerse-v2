import type {
  BaseWindow,
  MenuItem,
  MenuItemConstructorOptions,
} from "electron";
import { expect, it } from "vitest";

import {
  notesExportEnabled,
  notesExportMenuEntry,
} from "../src/main/notes-menu.js";
import { sidePanelMenuEntry } from "../src/main/side-panel-menu.js";

it("disables 导出笔记 until a PDF view shape is active", () => {
  expect(notesExportEnabled("none")).toBe(false);
  expect(notesExportEnabled("original")).toBe(true);
  const sent: string[] = [];
  const idle = notesExportMenuEntry(
    { label: "导出笔记…", event: "oi-export-notes" },
    "none",
    () => {
      sent.push("export");
    },
  );
  expect(idle.enabled).toBe(false);
  press(idle.click);
  expect(sent).toEqual([]);
  const live = notesExportMenuEntry(
    { label: "导出笔记…", event: "oi-export-notes" },
    "original",
    () => {
      sent.push("export");
    },
  );
  press(live.click);
  expect(sent).toEqual(["export"]);
});

it("opens 笔记 and 问答 from the view menu without accelerators", () => {
  const sent: string[] = [];
  const notes = sidePanelMenuEntry(
    { label: "笔记", event: "oi-view-notes" },
    "original",
    (event) => {
      sent.push(event);
    },
  );
  const qa = sidePanelMenuEntry(
    { label: "问答", event: "oi-view-qa" },
    "contrast",
    (event) => {
      sent.push(event);
    },
  );
  expect(notes.accelerator).toBeUndefined();
  expect(qa.accelerator).toBeUndefined();
  press(notes.click);
  press(qa.click);
  expect(sent).toEqual(["oi-view-notes", "oi-view-qa"]);
});

function press(click: MenuItemConstructorOptions["click"]): void {
  if (click === undefined) {
    throw new Error("click");
  }
  click({ label: "menu" } as MenuItem, {} as BaseWindow, {
    triggeredByAccelerator: false,
  });
}
