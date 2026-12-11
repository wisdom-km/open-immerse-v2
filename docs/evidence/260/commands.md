# 命令日志

PR #260。实现提交 `36728e4182b6a8a8e425f78c585223bfb0f572b3`。基线 `a6a0678ae708b7e406e7a0b73594b3c0afc85577`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。

## prettier

argv：`corepack pnpm exec prettier --write "packages/features/markdown/**/*.{ts,tsx}"`

退出码 0。写完测试与假端口之后跑过，提交前的格式检查包含在下面的 `check` 里。

## vitest（markdown core）

argv：`corepack pnpm exec vitest run packages/features/markdown/test/core`

退出码 0。Test Files 19 passed，Tests 68 passed，Type Errors no errors。失败 0，跳过 0。包含既有 `domain/parse` 测试。

## typecheck

argv：`corepack pnpm run typecheck`

退出码 0。随后 `check` 里又跑了一次。

argv：`corepack pnpm run typecheck:core`

退出码 0。补上 `@oi/kernel` 的 workspace 依赖之后通过。`check` 里又跑了一次。

## check

argv：`corepack pnpm run check`

提交 `36728e4182b6a8a8e425f78c585223bfb0f572b3` 上跑。退出码 0。

`check-file-size` 打印 1 个既有文件超过行数提示：`apps/desktop/src/main/view-menu-gate.ts` 604 行。本 PR 没有改它。

`check-deps`：no dependency violations found（515 modules，1585 dependencies cruised）。

`check-one-slice`：1 feature slice。

`check-commits`：subjects match Conventional Commits。

`check-pr-size`：2302 non-generated lines（"G12"），former hint 600。脚本只打印。

`codegen`：1 generators。随后 `git diff --exit-code` 退出码 0。

## vitest（全仓）

argv：`corepack pnpm test`

第一次退出码 1。Test Files 3 failed / 224 passed（227）。Tests 3 failed / 1117 passed / 3 skipped（1123）。失败的三个都是 5000 ms 超时，文件是 `tools/codegen/drift.test.ts`、`tools/check-hotspots/hotspot.test.ts`、`tools/check-one-slice/slice.test.ts`。本 PR 没有改这三处。

重跑 argv：`corepack pnpm exec vitest run tools/codegen/drift.test.ts tools/check-hotspots/hotspot.test.ts tools/check-one-slice/slice.test.ts`

退出码 0。Test Files 3 passed，Tests 6 passed。

## CI node 失败后的修复

GitHub Actions `node`（run 48847213006）在 `e667d25` 上失败。`node tools/check-arch-graph/check.mjs` 打印 `dependency-cruiser JSON could not be parsed`，退出码 1。同一条也让 `tools/check-arch-graph/check.test.ts` 的仓库图用例失败。原因是 `spawnSync` 默认只收 1 MiB，JSON 图约 1.06 MiB，子进程被 `ENOBUFS` 杀掉。

修复在 `tools/check-deps/launch-depcruise.mjs`：`maxBuffer` 改为 32 MiB。

argv：`node tools/check-arch-graph/check.mjs`  
退出码 0。undocumented 0，planned 12，unmapped 0，index 0。

argv：`node tools/check-arch-graph/check.mjs --strict`  
退出码 0。计数相同。

argv：`corepack pnpm exec vitest run tools/check-arch-graph/check.test.ts tools/check-deps/launch-depcruise.test.ts`  
退出码 0。2 个文件，9 个测试通过。
