# 命令日志

PR #271。D-02 补完的代码提交 `bb7b15814e2557327e81fac31c6c1987d1a0fc6e`。基线 official main `44563e00c4556a16ea8a4dc3d0aa93eeaf5ad17c`。本文件在该提交之后入库。下面这一轮的命令都在 `bb7b158` 上执行。

执行前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。本轮没有单独再打印 `node -v`。工作目录是仓库根。退出码是该条命令自己的退出码。交接写 `pnpm` 与 `npx vitest`。实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest`。先 `git fetch origin main`，退出码 0。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `44563e00c4556a16ea8a4dc3d0aa93eeaf5ad17c`。与交接稿基线相同。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。打印 `Lockfile is up to date, resolution step is skipped`、`Already up to date`、`Done in 596ms using pnpm v10.34.9`。警告：`Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

## markdown 测试

argv：`corepack pnpm exec vitest run packages/features/markdown`

退出码 0。Test Files 29 passed。Tests 109 passed。Type Errors no errors。

## codegen 与生成文件

argv：`corepack pnpm codegen`

退出码 0。打印 `codegen: 1 generators`。

argv：`git diff --exit-code -- apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts apps/desktop/src/main/ipc/registry.generated.ts`

退出码 0。三个生成文件没有差异。

## pnpm check

argv：`GATE_BASE=origin/main corepack pnpm check`

退出码 0。格式检查打印 `All matched files use Prettier code style!`。lint、typecheck、typecheck:core 随这条命令通过。`check-file-size` 打印 `1 files over the line hint ("G4")`，文件是既有的 `apps/desktop/src/main/view-menu-gate.ts`（604 行），本单未改它。`check-deps` 打印 `no dependency violations found`。`check-core-tests`、三份 license 检查通过。`check-one-slice` 打印 `1 feature slice(s)`。`check-commits` 打印 `subjects match Conventional Commits`。`check-hotspots` 通过。`check-pr-size` 打印 `1473 non-generated lines ("G12")` 与 `former hint 600`。这条数字不含本证据更新。codegen 再跑一次，打印 `codegen: 1 generators`。G7 的生成文件 diff 没有失败。

## check-docs

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。`check-docs: strict`。links、anchors、status、verbatim、tree、findings 都是 0。

## check-arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。`undocumented 0`，`planned 12`，`unmapped 0`，`index 0`。planned 的 12 条边是既有输出。

## 全仓 vitest

argv：`corepack pnpm exec vitest run`

退出码 1。Test Files 1 failed、241 passed（242）。Tests 1 failed、1196 passed、3 skipped（1200）。Type Errors no errors。失败是 `tools/check-one-slice/slice.test.ts`：`Test timed out in 5000ms`。与 D-02 的断言无关，和上一轮同一条偶发超时。

重跑 argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts`

退出码 0。Test Files 1 passed。Tests 1 passed。耗时 319ms。

## diff

argv：`git diff --name-only origin/main...HEAD`

退出码 0。当时 HEAD 是 `bb7b158`。28 个路径：获批的 2 条 desktop 测试、本证据文件，其余都在 `packages/features/markdown/`。新增 `src/domain/embed-image.ts` 与 `test/core/embed-image.test.ts`。

argv：`git diff --numstat origin/main...HEAD`

退出码 0。`check-pr-size` 计的非生成行数是 1473。本文件入库后这个数字会再加上证据文本的增量。

## 上一轮（扩展名停点，代码提交 3f76e1f）

实现提交 `3f76e1f4e1ddadcc4c5c9e73cf68e357773eb24a`。证据提交 `128298241ad5b28677ddea7c9313c69c6e4c1493`。那一轮 D-02 停在扩展名分界，没有 `embed-image.ts`。

执行前核对：`.nvmrc` 是 `22.23.4`。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。

### git rev-parse

argv：`git rev-parse origin/main`。退出码 0。打印 `44563e00c4556a16ea8a4dc3d0aa93eeaf5ad17c`。

### pnpm install

argv：`corepack pnpm install --frozen-lockfile`。退出码 0。`Done in 597ms using pnpm v10.34.9`。警告 `Ignored build scripts: esbuild@0.28.2`。锁文件没有改动。

### markdown 测试

argv：`corepack pnpm exec vitest run packages/features/markdown`。在 `3f76e1f` 上退出码 0。Test Files 28 passed。Tests 102 passed。

### codegen 与生成文件

argv：`corepack pnpm codegen`。退出码 0。`codegen: 1 generators`。

argv：`git diff --exit-code --` 三个生成文件。退出码 0。

### pnpm check

argv：`GATE_BASE=origin/main corepack pnpm check`。在 `3f76e1f` 上退出码 0。`check-pr-size` 打印 `671 non-generated lines ("G12")` 与 `former hint 600`。`view-menu-gate.ts` 仍是 604 行的既有提示。

### check-docs 与 check-arch-graph

两条 `--strict` 都是退出码 0。docs 的 links、anchors、status、verbatim、tree、findings 都是 0。arch-graph：`undocumented 0`，`planned 12`，`unmapped 0`，`index 0`。

### 全仓 vitest

在 `3f76e1f` 上退出码 0。Test Files 241 passed。Tests 1190 passed、3 skipped。

### 那一轮的失败与重跑

1. 格式提交之前，`pnpm check` 退出码 1，停在 Prettier（`remove-recent.ts`、`link-scheme.ts`）。
2. 同一棵未格式化的树上，全仓 vitest 退出码 1。`tools/gate-remediation/g1.test.ts` 因仓库不过 Prettier 失败。`tools/check-one-slice/slice.test.ts` 超时 5000 ms。
3. 格式提交标题用了 `style`，`pnpm check` 退出码 1，停在 Conventional Commits。改为 `chore` 后通过。
4. 重跑那两个失败文件，退出码 0。随后 `pnpm check` 与全仓 vitest 退出码 0。
