import {
  contextBridge,
  ipcRenderer,
  webUtils,
  type IpcRendererEvent,
} from "electron";

import { createOi, type IpcBridge } from "./oi.generated.js";
import { createPageImageVault } from "./page-image-vault.js";

const bridge: IpcBridge = {
  invoke(channel, payload) {
    return ipcRenderer.invoke(channel, payload);
  },
  invokeDropped(channel, file, payload) {
    const absolutePath = webUtils.getPathForFile(file);
    return ipcRenderer.invoke(channel, payload, absolutePath);
  },
  subscribe(channel, listener) {
    const wrapped = (_event: IpcRendererEvent, payload: unknown): void => {
      listener(payload);
    };
    ipcRenderer.on(channel, wrapped);
    return () => {
      ipcRenderer.removeListener(channel, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld("oi", createOi(bridge));

const vault = createPageImageVault();

contextBridge.exposeInMainWorld("oiExtract", {
  subscribeExtractPage(listener: (payload: unknown) => void) {
    const wrapped = (_event: IpcRendererEvent, payload: unknown): void => {
      listener(payload);
    };
    ipcRenderer.on("pdfExtract.onExtractPage", wrapped);
    return () => {
      ipcRenderer.removeListener("pdfExtract.onExtractPage", wrapped);
    };
  },
  submitPageExtract(payload: unknown) {
    return ipcRenderer.invoke("pdfExtract.submitPageExtract", payload);
  },
  registerPageImage(bytes: Uint8Array) {
    return Promise.resolve(vault.register(bytes));
  },
  readPageImage(assetId: string) {
    const bytes = vault.read(assetId);
    vault.drop(assetId);
    return bytes;
  },
  dropPageImage(assetId: string) {
    vault.drop(assetId);
  },
  clearPageImages() {
    vault.clear();
  },
});
