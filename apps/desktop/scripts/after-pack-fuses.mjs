import path from "node:path";

import { flipFuses } from "@electron/fuses";

import { fuseFlipConfig } from "./fuses-config.mjs";

/** electron-builder 要求 afterPack 使用 default export。 */
export default async function afterPack(context) {
  const binary = electronBinaryPath(context);
  const config = {
    ...fuseFlipConfig(),
    resetAdHocDarwinSignature:
      context.electronPlatformName === "darwin" && context.arch === 3,
  };
  await flipFuses(binary, config);
}

export function electronBinaryPath(context) {
  const product = context.packager.appInfo.productFilename;
  if (context.electronPlatformName === "darwin") {
    return path.join(context.appOutDir, `${product}.app`);
  }
  if (context.electronPlatformName === "win32") {
    return path.join(context.appOutDir, `${product}.exe`);
  }
  return path.join(context.appOutDir, context.packager.executableName);
}
