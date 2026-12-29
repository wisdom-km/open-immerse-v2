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
  size(column, 100, 100);
  column.getBoundingClientRect = () => rect(0, 100);
  page.getBoundingClientRect = () => rect(10, 90);
  expect(readVisible(column)).toBe(3);
});

it("returns no page when the translation pane clips the column to 1px", () => {
  const column = document.createElement("div");
  const page = document.createElement("article");
  page.dataset.page = "2";
  column.append(page);
  size(column, 0, 0);
  column.getBoundingClientRect = () => clippedRect();
  page.getBoundingClientRect = () => rect(40, 41);
  expect(readVisible(column)).toBeUndefined();
});

it("returns no page when the clipped column still reports a 1px box", () => {
  const column = document.createElement("div");
  const page = document.createElement("article");
  page.dataset.page = "1";
  column.append(page);
  size(column, 1, 1);
  column.getBoundingClientRect = () => clippedRect();
  page.getBoundingClientRect = () => clippedRect();
  expect(readVisible(column)).toBeUndefined();
});

it("reads the overlapping page when the column rect only reports top and bottom", () => {
  const column = document.createElement("div");
  const page = document.createElement("article");
  page.dataset.page = "3";
  column.append(page);
  size(column, 100, 100);
  column.getBoundingClientRect = () => ({ top: 0, bottom: 100 }) as DOMRect;
  page.getBoundingClientRect = () => ({ top: 10, bottom: 90 }) as DOMRect;
  expect(readVisible(column)).toBe(3);
});

it("returns no page when the column sits in an inert hidden pane", () => {
  const pane = document.createElement("div");
  pane.className = "oi-reader-pane oi-reader-pane-hidden";
  pane.setAttribute("inert", "");
  const column = document.createElement("div");
  const page = document.createElement("article");
  page.dataset.page = "1";
  column.append(page);
  pane.append(column);
  document.body.append(pane);
  size(column, 100, 100);
  column.getBoundingClientRect = () => rect(0, 100);
  page.getBoundingClientRect = () => rect(10, 90);
  expect(readVisible(column)).toBeUndefined();
  pane.remove();
});

function size(column: HTMLElement, width: number, height: number): void {
  Object.defineProperties(column, {
    clientWidth: { configurable: true, value: width },
    clientHeight: { configurable: true, value: height },
  });
}

function clippedRect(): DOMRect {
  return {
    x: 0,
    y: 40,
    top: 40,
    bottom: 41,
    left: 0,
    right: 1,
    width: 1,
    height: 1,
    toJSON() {
      return {};
    },
  };
}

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
