import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const packagedAppName = "Open Immerse";
export const packagedPackageName = "open-immerse";

export function brandStagePackage(stageRoot) {
  const file = path.join(stageRoot, "package.json");
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  manifest.name = packagedPackageName;
  manifest.productName = packagedAppName;
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}
