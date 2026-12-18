# 命令日志

PR #271。实现提交 `3f76e1f4e1ddadcc4c5c9e73cf68e357773eb24a`。基线 official main `44563e00c4556a16ea8a4dc3d0aa93eeaf5ad17c`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。交接写 `pnpm` 与 `npx vitest`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest`。成功的那一轮在 `3f76e1f` 上。本文件在随后的提交。第一次失败与重跑写在文末。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `44563e00c4556a16ea8a4dc3d0aa93eeaf5ad17c`。与交接稿基线相同。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。打印 `Lockfile is up to date, resolution step is skipped`、`Already up to date`、`Done in 597ms using pnpm v10.34.9`。另有一条警告：`Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。这一条在格式提交之前。锁文件之后没有变化，没有再跑。

## markdown 测试

argv：`corepack pnpm exec vitest run packages/features/markdown`

在 `3f76e1f` 上退出码 0。Test Files 28 passed。Tests 102 passed。Type Errors no errors。

## codegen 与生成文件

argv：`corepack pnpm codegen`

在 `3f76e1f` 上退出码 0。打印 `codegen: 1 generators`。

argv：`git diff --exit-code -- apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts apps/desktop/src/main/ipc/registry.generated.ts`

退出码 0。三个生成文件与工作区一致，没有手改。

## pnpm check

argv：`GATE_BASE=origin/main corepack pnpm check`

在 `3f76e1f` 上退出码 0。格式检查打印 `All matched files use Prettier code style!`。lint、typecheck、typecheck:core 通过。`check-file-size` 打印 `1 files over the line hint ("G4")`，文件是既有的 `apps/desktop/src/main/view-menu-gate.ts`（604 行），本单未改它，该步不因此失败。`check-deps` 打印 `no dependency violations found`。`check-core-tests`、三份 license 检查通过。`check-one-slice` 打印 `1 feature slice(s)`。`check-commits` 打印 `subjects match Conventional Commits`。`check-hotspots` 通过。`check-pr-size` 打印 `671 non-generated lines ("G12")` 与 `former hint 600`。codegen 再跑一次，打印 `codegen: 1 generators`。G7 的生成文件 diff 没有失败。

## check-docs

argv：`node tools/check-docs/check.mjs --strict`

在 `3f76e1f` 上退出码 0。`check-docs: strict`。links、anchors、status、verbatim、tree、findings 都是 0。

## check-arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

在 `3f76e1f` 上退出码 0。`undocumented 0`，`planned 12`，`unmapped 0`，`index 0`。planned 的 12 条边是既有输出，本单没有新增未映射边。

## 全仓 vitest

argv：`corepack pnpm exec vitest run`

在 `3f76e1f` 上退出码 0。Test Files 241 passed。Tests 1190 passed、3 skipped（1193）。Type Errors no errors。3 个 skip 在格式修复前的那次全仓运行里就已经是 3，不是本单新增。

## diff

argv：`git diff --name-only origin/main...HEAD`

退出码 0。23 个文件，都在 markdown 切片、获批的 2 条 desktop 测试，以及本证据文件之外的实现提交里。本文件入库后会多这一条路径。

argv：`git diff --numstat origin/main...HEAD`

退出码 0。实现提交合计约 671 行非生成改动（`check-pr-size` 的数字）。文件清单与 numstat 以 `3f76e1f` 为准，见该命令的原始输出：desktop 两条测试各 +1，其余都在 `packages/features/markdown/`。

## 失败与重跑

1. 在格式提交之前，`GATE_BASE=origin/main corepack pnpm check` 退出码 1。停在 Prettier。点名 `remove-recent.ts` 与 `link-scheme.ts`。随后 `chore(markdown)` 提交把这两处收成单行。
2. 同一次、仍在未格式化的树上，`corepack pnpm exec vitest run` 退出码 1。Test Files 2 failed、239 passed。Tests 2 failed、1188 passed、3 skipped。
   - `tools/gate-remediation/g1.test.ts`：`expected 1 to be +0`。当时仓库本身不过 Prettier，测试里「要求检查」的退出码变成 1。
   - `tools/check-one-slice/slice.test.ts`：`Test timed out in 5000ms`。
3. 格式提交之后、提交标题仍是 `style(markdown)` 时，`GATE_BASE=origin/main corepack pnpm check` 退出码 1。停在 Conventional Commits。`style` 不在允许的类型里。标题改为 `chore(markdown)` 后，该检查通过。
4. 重跑 argv：`corepack pnpm exec vitest run tools/gate-remediation/g1.test.ts tools/check-one-slice/slice.test.ts`。退出码 0。Test Files 2 passed。Tests 2 passed。
5. 标题改完之后再跑 `GATE_BASE=origin/main corepack pnpm check`，退出码 0。再跑全仓 `corepack pnpm exec vitest run`，退出码 0。见上面两节。
