import type { MenuItemConstructorOptions } from "electron";

import type { MenuItemSpec } from "./library-menu.js";
import type { ViewShape } from "./view-menu-mirror.js";

export function sidePanelMenuEnabled(shape: ViewShape): boolean {
  return shape !== "none";
}

export function sidePanelMenuEntry(
  item: MenuItemSpec,
  shape: ViewShape,
  dispatch: (event: string) => void,
): MenuItemConstructorOptions {
  return {
    label: item.label,
    enabled: sidePanelMenuEnabled(shape),
    click: () => {
      if (!sidePanelMenuEnabled(shape)) {
        return;
      }
      dispatch(item.event);
    },
  };
}
