// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { TaskChip } from "../../src/ui/task-chip.js";
import { TASK_CANCEL, TASK_EMPTY } from "../../src/ui/translation-copy.js";

afterEach(() => {
  cleanup();
  document.querySelector(".oi-egress-dialog")?.remove();
});

const progress = {
  documentId: "paper",
  done: 2,
  jobId: "job-1",
  step: "translate" as const,
  total: 8,
  unit: "pages" as const,
};

it("hides the chip when there is no progress", () => {
  const { container } = render(
    <TaskChip
      progress={undefined}
      cancelling={false}
      onCancel={() => undefined}
    />,
  );
  expect(container.textContent).toBe("");
});

it("opens a dialog with page progress and cancel", () => {
  const onCancel = vi.fn();
  render(
    <TaskChip progress={progress} cancelling={false} onCancel={onCancel} />,
  );
  const chip = screen.getByRole("button", { name: "翻译 2 / 8 页" });
  expect(chip.getAttribute("aria-expanded")).toBe("false");
  expect(chip.getAttribute("aria-haspopup")).toBe("dialog");
  fireEvent.click(chip);
  expect(chip.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("dialog", { name: "翻译任务" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: TASK_CANCEL }));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it("disables cancel while a cancel is in flight", () => {
  render(
    <TaskChip progress={progress} cancelling onCancel={() => undefined} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "翻译 2 / 8 页" }));
  const cancel = screen.getByRole("button", { name: TASK_CANCEL });
  expect(cancel).toHaveProperty("disabled", true);
  expect(cancel.getAttribute("aria-disabled")).toBe("true");
});

it("closes on Escape and returns focus to the chip", () => {
  render(
    <TaskChip
      progress={progress}
      cancelling={false}
      onCancel={() => undefined}
    />,
  );
  const chip = screen.getByRole("button", { name: "翻译 2 / 8 页" });
  fireEvent.click(chip);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(chip);
});

it("leaves Escape to the egress dialog when it is open", () => {
  render(
    <TaskChip
      progress={progress}
      cancelling={false}
      onCancel={() => undefined}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "翻译 2 / 8 页" }));
  const dialog = document.createElement("div");
  dialog.className = "oi-egress-dialog";
  document.body.appendChild(dialog);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.getByRole("dialog", { name: "翻译任务" })).toBeTruthy();
});

it("does not show the empty-task sentence while progress exists", () => {
  render(
    <TaskChip
      progress={progress}
      cancelling={false}
      onCancel={() => undefined}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "翻译 2 / 8 页" }));
  expect(screen.queryByText(TASK_EMPTY)).toBeNull();
});
