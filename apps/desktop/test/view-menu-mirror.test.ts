import { expect, it } from "vitest";

import {
  viewBilingualEvent,
  viewOriginalEvent,
  viewTranslationEvent,
} from "../src/main/library-menu.js";
import {
  viewSlotDescriptions,
  type ViewShape,
} from "../src/main/view-menu-mirror.js";

const labels = ["原文", "对照", "译文"] as const;
const events = [
  viewOriginalEvent,
  viewBilingualEvent,
  viewTranslationEvent,
] as const;
const shapes = ["none", "original", "contrast", "translation"] as const;

it("omits type and checked for every view shape", () => {
  for (const shape of shapes) expectPlain(shape);
});

function expectPlain(shape: ViewShape): void {
  const slots = viewSlotDescriptions(shape);
  expect(slots.map((slot) => slot.label)).toEqual([...labels]);
  expect(slots.map((slot) => slot.event)).toEqual([...events]);
  for (const slot of slots) {
    expect(slot).not.toHaveProperty("checked");
    expect(slot).not.toHaveProperty("type");
  }
}
