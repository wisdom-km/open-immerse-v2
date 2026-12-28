// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

import { watchConsentDialog } from "../../src/ui/consent-settle.js";

afterEach(() => {
  document.querySelector(".oi-egress-dialog")?.remove();
});

it("does not settle before the egress dialog has appeared", async () => {
  const onSettled = vi.fn();
  const stop = watchConsentDialog(onSettled);
  await frames(12);
  expect(onSettled).not.toHaveBeenCalled();
  const dialog = document.createElement("div");
  dialog.className = "oi-egress-dialog";
  document.body.appendChild(dialog);
  await frames(2);
  expect(onSettled).not.toHaveBeenCalled();
  dialog.remove();
  await vi.waitFor(() => {
    expect(onSettled).toHaveBeenCalledTimes(1);
  });
  stop();
});

async function frames(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => {
        resolve();
      });
    });
  }
}
