import path from "node:path";
import { expect, it } from "vitest";

import { resolveRendererRoot } from "../src/main/renderer-root.js";

function missing(): boolean {
  return false;
}

it("keeps unpackaged renderer at src/renderer when the main file uses POSIX paths", () => {
  expect(
    resolveRendererRoot({
      isPackaged: false,
      mainFile: "/opt/open-immerse/dist/main/index.js",
      appPath: "/ignored/app-path",
      existsSync: missing,
      pathApi: path.posix,
    }),
  ).toBe("/opt/open-immerse/src/renderer");
});

it("keeps unpackaged renderer at src/renderer when the main file uses Windows paths", () => {
  expect(
    resolveRendererRoot({
      isPackaged: false,
      mainFile: "C:\\open-immerse\\dist\\main\\index.js",
      appPath: "C:\\ignored\\app-path",
      existsSync: missing,
      pathApi: path.win32,
    }),
  ).toBe("C:\\open-immerse\\src\\renderer");
});

it("uses appPath/renderer when packaged and that directory exists on POSIX", () => {
  const appPath = "/opt/OpenImmerse/resources/app.asar";
  expect(
    resolveRendererRoot({
      isPackaged: true,
      mainFile: `${appPath}/dist/main/index.js`,
      appPath,
      existsSync: (target) => target === `${appPath}/renderer`,
      pathApi: path.posix,
    }),
  ).toBe("/opt/OpenImmerse/resources/app.asar/renderer");
});

it("uses appPath/renderer when packaged and that directory exists on Windows", () => {
  const appPath = "C:\\OpenImmerse\\resources\\app.asar";
  expect(
    resolveRendererRoot({
      isPackaged: true,
      mainFile: `${appPath}\\dist\\main\\index.js`,
      appPath,
      existsSync: (target) => target === `${appPath}\\renderer`,
      pathApi: path.win32,
    }),
  ).toBe("C:\\OpenImmerse\\resources\\app.asar\\renderer");
});

it("falls back to appPath/src/renderer when packaged renderer is missing on POSIX", () => {
  const appPath = "/opt/OpenImmerse/resources/app.asar";
  expect(
    resolveRendererRoot({
      isPackaged: true,
      mainFile: `${appPath}/dist/main/index.js`,
      appPath,
      existsSync: (target) => target === `${appPath}/src/renderer`,
      pathApi: path.posix,
    }),
  ).toBe("/opt/OpenImmerse/resources/app.asar/src/renderer");
});

it("falls back to appPath/src/renderer when packaged renderer is missing on Windows", () => {
  const appPath = "C:\\OpenImmerse\\resources\\app.asar";
  expect(
    resolveRendererRoot({
      isPackaged: true,
      mainFile: `${appPath}\\dist\\main\\index.js`,
      appPath,
      existsSync: (target) => target === `${appPath}\\src\\renderer`,
      pathApi: path.win32,
    }),
  ).toBe("C:\\OpenImmerse\\resources\\app.asar\\src\\renderer");
});

it("defaults to appPath/renderer when packaged and neither candidate exists", () => {
  expect(
    resolveRendererRoot({
      isPackaged: true,
      mainFile: "/opt/OpenImmerse/resources/app.asar/dist/main/index.js",
      appPath: "/opt/OpenImmerse/resources/app.asar",
      existsSync: missing,
      pathApi: path.posix,
    }),
  ).toBe("/opt/OpenImmerse/resources/app.asar/renderer");
});

it("resolves preload beside dist/main for both POSIX and Windows layouts", () => {
  expect(
    path.posix.join(
      path.posix.dirname("/opt/open-immerse/dist/main/index.js"),
      "../preload/index.cjs",
    ),
  ).toBe("/opt/open-immerse/dist/preload/index.cjs");
  expect(
    path.win32.join(
      path.win32.dirname("C:\\open-immerse\\dist\\main\\index.js"),
      "../preload/index.cjs",
    ),
  ).toBe("C:\\open-immerse\\dist\\preload\\index.cjs");
  expect(
    path.posix.join(
      path.posix.dirname(
        "/opt/OpenImmerse/resources/app.asar/dist/main/index.js",
      ),
      "../preload/index.cjs",
    ),
  ).toBe("/opt/OpenImmerse/resources/app.asar/dist/preload/index.cjs");
});
