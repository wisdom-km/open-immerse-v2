import { app, BrowserWindow } from "electron";

import {
  createPageImageHost,
  type PageImageHost,
  type PageImageTarget,
} from "./page-image-host.js";
import type { PageImageChannel } from "./page-image-protocol.js";

export type ExtractEventTarget = PageImageTarget & {
  readonly webContents?: PageImageTarget["webContents"] & {
    send?(channel: string, payload: unknown): void;
  };
};

export type ExtractEvents = {
  readonly emitExtractPage: (payload: unknown) => void;
  readonly pullPageImage: (assetId: string) => Promise<Uint8Array | undefined>;
  readonly close?: () => void;
};

export type ExtractEventsOptions = {
  readonly listWindows?: () => readonly ExtractEventTarget[];
  readonly createChannel?: () => PageImageChannel;
};

const extractChannel = "pdfExtract.onExtractPage";

export function createExtractEvents(
  options: ExtractEventsOptions = {},
): ExtractEvents {
  const listWindows = options.listWindows ?? liveWindows;
  const images = createPageImageHost(
    options.createChannel === undefined
      ? {}
      : { createChannel: options.createChannel },
  );
  bindWindows(listWindows, images);
  watchCreatedWindows(options.listWindows, images);
  return {
    emitExtractPage(payload) {
      for (const target of windowsOf(listWindows)) {
        images.attach(target);
        images.offer(target);
        sendTo(target, payload);
      }
    },
    pullPageImage(assetId) {
      return Promise.resolve(images.take(assetId));
    },
    close() {
      images.close();
    },
  };
}

function watchCreatedWindows(
  listWindows: ExtractEventsOptions["listWindows"],
  images: PageImageHost,
): void {
  if (listWindows !== undefined) {
    return;
  }
  try {
    app.on("browser-window-created", (_event, win) => {
      images.attach(win);
      images.offer(win);
    });
  } catch {
    return;
  }
}

function bindWindows(
  listWindows: () => readonly ExtractEventTarget[],
  images: PageImageHost,
): void {
  for (const target of windowsOf(listWindows)) {
    images.attach(target);
    images.offer(target);
  }
}

function sendTo(target: ExtractEventTarget, payload: unknown): void {
  if (!windowReady(target)) {
    return;
  }
  const contents = target.webContents;
  const send = contents?.send;
  if (contents === undefined || typeof send !== "function") {
    return;
  }
  try {
    send.call(contents, extractChannel, payload);
  } catch {
    return;
  }
}

function windowsOf(
  listWindows: () => readonly ExtractEventTarget[],
): readonly ExtractEventTarget[] {
  try {
    return listWindows();
  } catch {
    return [];
  }
}

function liveWindows(): readonly ExtractEventTarget[] {
  try {
    return BrowserWindow.getAllWindows();
  } catch {
    return [];
  }
}

function windowReady(target: ExtractEventTarget): boolean {
  if (callFlag(() => target.isDestroyed())) {
    return false;
  }
  const contents = target.webContents;
  if (contents === undefined) {
    return false;
  }
  return (
    !callFlag(() => contents.isDestroyed?.() === true) &&
    !callFlag(() => contents.isLoading?.() === true) &&
    !callFlag(() => contents.isLoadingMainFrame?.() === true)
  );
}

function callFlag(check: () => boolean): boolean {
  try {
    return check();
  } catch {
    return true;
  }
}
