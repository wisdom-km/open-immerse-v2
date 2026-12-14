# 命令日志

PR #262。实现提交 `a7c5d7017a9e5ce4192803f79fdb266191f3595a`。基线 `0e618a6927833a071d136e0277bf02eccb10b97d`（`origin/main`）。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。

本地 `main` 仍停在 `c90a83de0c52d04a9b517f0e3b61769dfab39708`。`origin/main` 是基线 SHA。下面的 `check` 设了 `GATE_BASE=origin/main`。

## prettier

argv：`corepack pnpm exec prettier --write "packages/features/markdown/src/adapters/**/*.ts" "packages/features/markdown/test/adapters/**/*.ts"`

退出码 0。在 `f287260` 之前跑过。`a7c5d70` 上的 `check:format` 再次确认格式。

## vitest（markdown core 与 adapters）

argv：`corepack pnpm exec vitest run packages/features/markdown/test/adapters packages/features/markdown/test/core`

退出码 0。Test Files 23 passed，Tests 87 passed，Type Errors no errors。失败 0，跳过 0。这是 `f287260` 的树，含既有 core。

`a7c5d70` 去掉 `@oi/kernel` 直接导入之后：

argv：`corepack pnpm exec eslint packages/features/markdown/src/adapters --max-warnings 0`

退出码 0。

argv：`corepack pnpm exec vitest run packages/features/markdown/test/adapters tools/check-arch-graph/check.test.ts tools/codegen/drift.test.ts tools/check-hotspots/hotspot.test.ts tools/check-one-slice/slice.test.ts`

退出码 0。Test Files 8 passed，Tests 33 passed。其中适配器 19。架构图不再报 ADP → K。

## check

argv：`GATE_BASE=origin/main corepack pnpm run check`

提交 `a7c5d7017a9e5ce4192803f79fdb266191f3595a` 上跑。退出码 0。

`check-file-size` 打印 1 个既有文件超过行数提示：`apps/desktop/src/main/view-menu-gate.ts` 604 行。本 PR 没有改它。扫描 615 个源文件。

`check-deps`：no dependency violations found（524 modules，1629 dependencies cruised）。

`check-one-slice`：1 feature slice。

`check-commits`：subjects match Conventional Commits。

`check-hotspots`：没有点名文件超过行数提示。

`check-pr-size`：1218 non-generated lines（"G12"），former hint 600。脚本只打印。

`codegen`：1 generators。随后 `git diff --exit-code` 随 `check` 退出码 0。

## vitest（全仓）

argv：`corepack pnpm test`

提交 `a7c5d7017a9e5ce4192803f79fdb266191f3595a` 上第一次退出码 1。Test Files 3 failed / 228 passed（231）。Tests 3 failed / 1136 passed / 3 skipped（1142）。失败的三个都是 5000 ms 超时，文件是 `tools/check-commits/message.test.ts`、`tools/check-one-slice/slice.test.ts`、`tools/check-pr-size/limit.test.ts`。本 PR 没有改这三处。

重跑 argv：`corepack pnpm exec vitest run tools/check-commits/message.test.ts tools/check-one-slice/slice.test.ts tools/check-pr-size/limit.test.ts`

退出码 0。Test Files 3 passed，Tests 5 passed。

## 更早一次全仓失败

`f287260` 上 `corepack pnpm test` 退出码 1。除同类超时外，`tools/check-arch-graph/check.test.ts` 报 `arch-edge-undocumented ADP K`，指向适配器对 `@oi/kernel` 的类型导入。`a7c5d70` 去掉该导入。上面的架构图用例在该提交上通过。
