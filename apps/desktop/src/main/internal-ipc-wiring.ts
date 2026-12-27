import { BrowserWindow, ipcMain, type IpcMainInvokeEvent } from "electron";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import {
  isAppSender,
  type AppWindow,
  type IpcInvokeEvent,
} from "./ipc/sender-frame.js";

export const internalCommandChannels = [
  "translation.startDocument",
  "translation.cancelDocument",
  "translation.getBlocks",
  "translation.retranslateBlock",
  "settings.answerEgressConsent",
  "settings.withdrawEgressConsent",
  "settings.setEgressPromptEnabled",
  "settings.getEgressPromptEnabled",
  "settings.listEgressDestinations",
  "settings.saveAiService",
  "settings.getAiServiceStatus",
  "pdfExtract.submitPageExtract",
] as const;

export function wireInternalIpc(options: {
  readonly handlers: ReadonlyMap<string, IpcCommandHandler>;
}): void {
  for (const channel of internalCommandChannels) {
    const handler = options.handlers.get(channel);
    if (handler === undefined) {
      continue;
    }
    ipcMain.handle(channel, (event, payload: unknown) =>
      invokeInternal(channel, handler, event, payload),
    );
  }
}

async function invokeInternal(
  channel: string,
  handler: IpcCommandHandler,
  event: IpcMainInvokeEvent,
  payload: unknown,
): Promise<unknown> {
  if (!isAppSender(asInvokeEvent(event), appFrames())) {
    return {
      ok: false,
      error: { code: "sender_rejected", retryable: false },
    };
  }
  try {
    return await handler(payload, {
      requestId: channel,
      senderWebContentsId: event.sender.id,
    });
  } catch {
    return {
      ok: false,
      error: { code: "handler_threw", retryable: true },
    };
  }
}

function asInvokeEvent(event: IpcMainInvokeEvent): IpcInvokeEvent {
  return {
    senderFrame: event.senderFrame,
    sender: { id: event.sender.id },
  };
}

function appFrames(): readonly AppWindow[] {
  return BrowserWindow.getAllWindows().map((win) => ({
    senderId: win.webContents.id,
    mainFrame: win.webContents.mainFrame,
  }));
}
