import type { MenuItemConstructorOptions } from "electron";

import { viewTermsEvent, type MenuItemSpec } from "./library-menu.js";
import type { ViewShape } from "./view-menu-mirror.js";

export { viewTermsEvent };

export function termsMenuEnabled(shape: ViewShape): boolean {
  return shape !== "none";
}

export function termsMenuEntry(
  item: MenuItemSpec,
  shape: ViewShape,
  dispatch: (event: string) => void,
): MenuItemConstructorOptions {
  return {
    label: item.label,
    enabled: termsMenuEnabled(shape),
    click: () => {
      if (!termsMenuEnabled(shape)) {
        return;
      }
      dispatch(item.event);
    },
  };
}
