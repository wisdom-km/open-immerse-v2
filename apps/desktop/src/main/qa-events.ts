import { BrowserWindow } from "electron";

import type { QaMainDeps } from "@oi/feature-qa/adapters";

import { payloadMatches } from "./ipc/payload-schema.js";
import { ipcRegistry, type IpcJsonSchema } from "./ipc/registry.generated.js";

const channel = "qa.onAnswerDelta";

const fallbackPayload: IpcJsonSchema = {
  additionalProperties: false,
  properties: {
    sessionId: { type: "string" },
    messageId: { type: "string" },
    closedBlocks: { type: "array" },
    unclosedTail: { type: "string" },
    citations: { type: "array" },
    status: { type: "string" },
    done: { type: "boolean" },
  },
  required: [
    "sessionId",
    "messageId",
    "closedBlocks",
    "unclosedTail",
    "citations",
    "status",
    "done",
  ],
  type: "object",
};

export type QaEvents = NonNullable<QaMainDeps["events"]> & {
  readonly release: () => void;
};

export function createQaEvents(): QaEvents {
  const state = { released: false };
  return {
    publish(payload) {
      if (state.released) {
        return;
      }
      if (!payloadMatches(eventPayload(), payload)) {
        return;
      }
      for (const win of liveWindows()) {
        sendTo(win, payload);
      }
    },
    release() {
      state.released = true;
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

function sendTo(
  target: BrowserWindow,
  payload: Parameters<QaEvents["publish"]>[0],
): void {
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
