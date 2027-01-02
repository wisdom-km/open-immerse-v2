import type { MenuItemConstructorOptions } from "electron";

import type { MenuItemSpec } from "./library-menu.js";
import type { ViewShape } from "./view-menu-mirror.js";

export const exportNotesEvent = "oi-export-notes";

export function notesExportEnabled(shape: ViewShape): boolean {
  return shape !== "none";
}

export function notesExportMenuEntry(
  item: MenuItemSpec,
  shape: ViewShape,
  exportNotes: () => void,
): MenuItemConstructorOptions {
  return {
    label: item.label,
    enabled: notesExportEnabled(shape),
    click: () => {
      if (!notesExportEnabled(shape)) {
        return;
      }
      exportNotes();
    },
  };
}
