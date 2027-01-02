import path from "node:path";

export type RendererPathApi = {
  readonly resolve: (...parts: string[]) => string;
  readonly dirname: (target: string) => string;
  readonly join: (...parts: string[]) => string;
};

export type RendererRootInput = {
  readonly isPackaged: boolean;
  readonly mainFile: string;
  readonly appPath: string;
  readonly existsSync: (target: string) => boolean;
  readonly pathApi?: RendererPathApi;
};

/** 打包后默认约定：asar 内 `app.getAppPath()/renderer`，配合 OnlyLoadAppFromAsar。 */
export function resolveRendererRoot(input: RendererRootInput): string {
  const paths = input.pathApi ?? path;
  if (!input.isPackaged) {
    return paths.resolve(paths.dirname(input.mainFile), "../../src/renderer");
  }
  const packagedRenderer = paths.join(input.appPath, "renderer");
  if (input.existsSync(packagedRenderer)) {
    return packagedRenderer;
  }
  const sourceRenderer = paths.join(input.appPath, "src", "renderer");
  if (input.existsSync(sourceRenderer)) {
    return sourceRenderer;
  }
  return packagedRenderer;
}
