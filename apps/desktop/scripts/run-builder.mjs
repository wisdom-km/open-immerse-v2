import { spawnSync } from "node:child_process";
import path from "node:path";
import { argv, env, execPath, exit } from "node:process";
import { fileURLToPath } from "node:url";

const desktop = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const builder = path.join(
  desktop,
  "node_modules",
  "electron-builder",
  "cli.js",
);
const args = argv.slice(2);

const result = spawnSync(
  execPath,
  [builder, "--config", "electron-builder.yml", ...args],
  {
    cwd: desktop,
    stdio: "inherit",
    env: {
      ...env,
      CSC_IDENTITY_AUTO_DISCOVERY: "false",
    },
  },
);

if (result.error !== undefined) {
  throw result.error;
}
exit(result.status === null ? 1 : result.status);
