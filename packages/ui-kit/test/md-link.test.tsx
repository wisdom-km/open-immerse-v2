// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { MdLink } from "../src/markdown/md-link.js";

afterEach(() => {
  cleanup();
});

it("renders a native button that can take focus when onLink is passed", () => {
  const onLink = vi.fn();
  const { container } = render(
    <MdLink destination="https://example.com/paper" onLink={onLink}>
      这里
    </MdLink>,
  );
  const link = container.querySelector("[data-md-link]");
  expect(link).not.toBeNull();
  expect(link?.tagName).toBe("BUTTON");
  expect(link?.getAttribute("type")).toBe("button");
  expect((link as HTMLButtonElement).tabIndex).toBe(0);
  (link as HTMLButtonElement).focus();
  expect(document.activeElement).toBe(link);
  expect(container.querySelector("a")).toBeNull();
  fireEvent.click(link as Element);
  expect(onLink).toHaveBeenCalledTimes(1);
  expect(onLink).toHaveBeenCalledWith("https://example.com/paper");
});

it("keeps a span that cannot be focused when onLink is missing", () => {
  const { container } = render(<MdLink destination="mailto:a@b.c">信</MdLink>);
  const link = container.querySelector("[data-md-link]");
  expect(link?.tagName).toBe("SPAN");
  expect(container.querySelector("button")).toBeNull();
  expect(container.querySelector("a")).toBeNull();
  expect((link as HTMLElement).tabIndex).toBe(-1);
  expect(container.textContent).toBe("信");
  expect(container.innerHTML.includes("mailto:")).toBe(false);
});
