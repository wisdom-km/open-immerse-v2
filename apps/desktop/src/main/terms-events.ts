import { BrowserWindow } from "electron";

import type { TermsEventPublisher } from "@oi/feature-term-extraction";

import { payloadMatches } from "./ipc/payload-schema.js";
import { ipcRegistry, type IpcJsonSchema } from "./ipc/registry.generated.js";

type TermsChangedPayload = Parameters<TermsEventPublisher["publish"]>[0];

const channel = "terms.onChanged";

const fallbackPayload: IpcJsonSchema = {
  additionalProperties: false,
  properties: {
    documentId: { type: "string" },
    state: { type: "object" },
  },
  required: ["documentId", "state"],
  type: "object",
};

export type TermsEvents = TermsEventPublisher & {
  readonly release: () => void;
};

export function createTermsEvents(): TermsEvents {
  let released = false;
  return {
    publish(payload: TermsChangedPayload) {
      if (released) {
        return;
      }
      const schema = eventPayload();
      if (!payloadMatches(schema, payload)) {
        return;
      }
      for (const win of liveWindows()) {
        sendTo(win, payload);
      }
    },
    release() {
      released = true;
    },
  };
}

function eventPayload(): IpcJsonSchema {
  for (const entry of ipcRegistry) {
    if (entry.kind === "event" && entry.channel === channel) {
      return entry.payload;
    }
  }
  return fallbackPayload;
}

function liveWindows(): readonly BrowserWindow[] {
  try {
    return BrowserWindow.getAllWindows();
  } catch {
    return [];
  }
}

function sendTo(target: BrowserWindow, payload: TermsChangedPayload): void {
  try {
    if (target.isDestroyed()) {
      return;
    }
    const contents = target.webContents;
    if (contents.isDestroyed()) {
      return;
    }
    contents.send(channel, payload);
  } catch {
    return;
  }
}
