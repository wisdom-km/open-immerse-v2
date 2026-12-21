// @vitest-environment happy-dom
import { expect, it } from "vitest";

import { readVisible } from "../../src/ui/use-reader-session.js";

it("returns no page when the column box has no size", () => {
  const column = document.createElement("div");
  const page = document.createElement("article");
  page.dataset.page = "3";
  column.append(page);
  column.getBoundingClientRect = () => rect(0, 0);
  page.getBoundingClientRect = () => rect(0, 0);
  expect(readVisible(column)).toBeUndefined();
});

it("reads the overlapping page when the column box is visible", () => {
  const column = document.createElement("div");
  const page = document.createElement("article");
  page.dataset.page = "3";
  column.append(page);
  column.getBoundingClientRect = () => rect(0, 100);
  page.getBoundingClientRect = () => rect(10, 90);
  expect(readVisible(column)).toBe(3);
});

function rect(top: number, bottom: number): DOMRect {
  return {
    x: 0,
    y: top,
    top,
    bottom,
    left: 0,
    right: 100,
    width: 100,
    height: bottom - top,
    toJSON() {
      return {};
    },
  };
}
