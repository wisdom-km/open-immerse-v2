// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";

import {
  consentDialogOpen,
  overlayBlocksEscape,
} from "../../src/ui/consent-settle.js";

afterEach(() => {
  document.querySelector(".oi-egress-dialog")?.remove();
  document.querySelector(".oi-settings")?.remove();
});

it("blocks Escape while the egress dialog or settings overlay is open", () => {
  expect(consentDialogOpen()).toBe(false);
  expect(overlayBlocksEscape()).toBe(false);
  const dialog = document.createElement("div");
  dialog.className = "oi-egress-dialog";
  document.body.appendChild(dialog);
  expect(consentDialogOpen()).toBe(true);
  expect(overlayBlocksEscape()).toBe(true);
  dialog.remove();
  const settings = document.createElement("section");
  settings.className = "oi-settings";
  document.body.appendChild(settings);
  expect(overlayBlocksEscape()).toBe(true);
});
