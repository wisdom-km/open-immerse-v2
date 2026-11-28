import {
  viewBilingualEvent,
  viewOriginalEvent,
  viewTranslationEvent,
} from "./library-menu.js";

export type ViewShape = "none" | "original" | "contrast" | "translation";

export type PlainViewSlot = {
  readonly label: string;
  readonly event: string;
};

export type ViewSlotDescription = PlainViewSlot;

const slots = [
  { label: "原文", event: viewOriginalEvent },
  { label: "对照", event: viewBilingualEvent },
  { label: "译文", event: viewTranslationEvent },
] as const;

/** 三种栏位都是普通菜单项。形状不写进 type 或 checked，菜单不标当前栏位。 */
export function viewSlotDescriptions(
  shape: ViewShape,
): readonly ViewSlotDescription[] {
  switch (shape) {
    case "none":
    case "original":
    case "contrast":
    case "translation":
      return slots.map((slot) => ({ label: slot.label, event: slot.event }));
    default: {
      const unexpected: never = shape;
      return unexpected;
    }
  }
}
