// @vitest-environment happy-dom
import { KATEX_SAFE_OPTIONS } from "@oi/contracts";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { MathBlock, MathInline } from "../src/markdown/math.js";

type RenderCall = (tex: string, element: HTMLElement, options?: object) => void;

const renderMock = vi.hoisted(() =>
  vi.fn<RenderCall>((tex, element) => {
    const shown = document.createElement("span");
    shown.className = "katex";
    shown.textContent = tex;
    element.append(shown);
  }),
);

vi.mock("katex", () => ({
  default: {
    render: (tex: string, element: HTMLElement, options?: object) => {
      renderMock(tex, element, options);
    },
  },
}));

afterEach(() => {
  renderMock.mockReset();
  renderMock.mockImplementation((tex: string, element: HTMLElement) => {
    const shown = document.createElement("span");
    shown.className = "katex";
    shown.textContent = tex;
    element.append(shown);
  });
  cleanup();
});

it("passes the shared KaTeX options object for inline math", () => {
  render(<MathInline tex="a+b" />);
  expect(renderMock).toHaveBeenCalledTimes(1);
  expect(renderMock.mock.calls[0]?.[2]).toBe(KATEX_SAFE_OPTIONS);
  expect(document.querySelector(".katex")).not.toBeNull();
  expect(document.querySelectorAll("a")).toHaveLength(0);
});

it("adds only displayMode for block math", () => {
  render(<MathBlock tex="a+b" />);
  const options = renderMock.mock.calls[0]?.[2];
  expect(options).toMatchObject(KATEX_SAFE_OPTIONS);
  expect(options).toHaveProperty("displayMode", true);
  expect(options).not.toBe(KATEX_SAFE_OPTIONS);
});

it("does not call KaTeX for a blocked formula and shows the source", () => {
  const tex = "\\href{javascript:alert(1)}{x}";
  render(<MathInline tex={tex} blocked="untrusted_command" />);
  expect(renderMock).not.toHaveBeenCalled();
  const error = document.querySelector("[data-math-error]");
  expect(error?.textContent).toBe(tex);
  expect(document.querySelector("[data-math]")).toBeNull();
  expect(document.querySelectorAll("a")).toHaveLength(0);
  expect(document.body.innerHTML.includes("file://")).toBe(false);
});

it("shows the source when KaTeX throws", () => {
  renderMock.mockImplementation(() => {
    throw new Error("bad tex");
  });
  render(<MathInline tex="not-a-command" />);
  const error = document.querySelector("[data-math-error]");
  expect(error?.textContent).toBe("not-a-command");
  expect((error?.textContent ?? "").length).toBeGreaterThan(0);
  expect(document.querySelector("[data-math]")).toBeNull();
});

it("shows the source when KaTeX output contains the error color", () => {
  renderMock.mockImplementation((_tex: string, element: HTMLElement) => {
    const mark = document.createElement("span");
    mark.setAttribute("style", "color:#cc0000");
    element.append(mark);
  });
  render(<MathBlock tex="E" />);
  const error = document.querySelector("[data-math-error]");
  expect(error?.textContent).toBe("E");
  expect(document.body.innerHTML.toLowerCase().includes("#cc0000")).toBe(false);
  expect(document.querySelector(".katex")).toBeNull();
});
