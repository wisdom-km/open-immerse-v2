import type { MenuItemConstructorOptions } from "electron";
import { expect, it } from "vitest";

import { termsMenuEnabled, termsMenuEntry } from "../src/main/terms-menu.js";

it("enables the terms menu only when a PDF view shape is active", () => {
  expect(termsMenuEnabled("none")).toBe(false);
  expect(termsMenuEnabled("original")).toBe(true);
  expect(termsMenuEnabled("contrast")).toBe(true);
  expect(termsMenuEnabled("translation")).toBe(true);
});

it("does not dispatch 术语 while the menu item is disabled", () => {
  const sent: string[] = [];
  const idle = termsMenuEntry(
    { label: "术语", event: "oi-view-terms" },
    "none",
    (event) => {
      sent.push(event);
    },
  );
  expect(idle.enabled).toBe(false);
  expect(idle.accelerator).toBeUndefined();
  press(idle.click);
  expect(sent).toEqual([]);
  const live = termsMenuEntry(
    { label: "术语", event: "oi-view-terms" },
    "original",
    (event) => {
      sent.push(event);
    },
  );
  press(live.click);
  expect(sent).toEqual(["oi-view-terms"]);
});

function press(click: MenuItemConstructorOptions["click"]): void {
  if (click === undefined) {
    throw new Error("click");
  }
  click({} as never, undefined, {});
}
