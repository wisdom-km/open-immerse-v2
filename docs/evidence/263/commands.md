# 命令日志

PR #263。实现提交 `f8fa0753bc94fa3df0c483fc60f27ebb260f23cc`。基线 official main `7520a4a555e7237bc643e3151d132050272ff3de`。

执行前核对：`.nvmrc` 是 `22.23.4`。启动时默认 `node` 是 `/exec-daemon/node` v22.24.0。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。git 不是浅克隆，当时 `git rev-list --count HEAD` 是 180。磁盘 `/` 可用约 246G，inode 使用约 3%。临时目录是 `/tmp`。

`corepack pnpm install --frozen-lockfile` 退出码 0。Lockfile is up to date，Already up to date。

## prettier

argv：`corepack pnpm exec prettier --write packages/features/markdown/src/adapters/markdown-main.ts packages/features/markdown/test/adapters/markdown-main.test.ts packages/features/markdown/package.json packages/features/markdown/tsconfig.build.json packages/features/markdown/README.md`

退出码 0。两个 `.ts` 打印 unchanged。`check:format` 在提交上再确认了一次。

## eslint

argv：`corepack pnpm exec eslint packages/features/markdown/src/adapters/markdown-main.ts packages/features/markdown/test/adapters/markdown-main.test.ts --max-warnings 0`

退出码 0。提交前，工作树与 `f8fa075` 相同。

## vitest（公开入口）

argv：`corepack pnpm exec vitest run packages/features/markdown/test/adapters/markdown-main.test.ts`

退出码 0。Test Files 1 passed（1）。Tests 4 passed（4）。Type Errors no errors。失败 0，跳过 0。提交前跑的，工作树随后原样成为 `f8fa075`，中间没有再改这些文件。没有跑全仓 `corepack pnpm test`。

## 构建产物

argv：`corepack pnpm exec tsc -p packages/features/markdown/tsconfig.build.json --pretty false`

退出码 0。`packages/features/markdown/dist/adapters/markdown-main.js` 生成。`.gitignore` 忽略 `dist/`，没有入库。

随后用 Node 从该 `dist` 文件导入四个工厂和 `markdownMigrationsDirectory()`。返回目录等于 `packages/features/markdown/migrations`。退出码 0，打印 `dist entry ok`。

## check:deps（提交前）

argv：`corepack pnpm run check:deps`

退出码 0。`no dependency violations found (526 modules, 1641 dependencies cruised)`。没有改 `tools/check-deps/tsconfig.paths.json`。

## check

argv：`GATE_BASE=origin/main corepack pnpm run check`

提交 `f8fa0753bc94fa3df0c483fc60f27ebb260f23cc` 上跑。退出码 0。

`check-file-size` 打印 1 个既有文件超过行数提示：`apps/desktop/src/main/view-menu-gate.ts` 604 行。本 PR 没有改它。扫描 617 个源文件。

`check-deps`：no dependency violations found（526 modules，1641 dependencies cruised）。

`check-one-slice`：1 feature slice。

`check-commits`：subjects match Conventional Commits。

`check-hotspots`：line count only。

`check-pr-size`：150 non-generated lines（"G12"）。脚本只打印。

`codegen`：1 generators。随后 `git diff --exit-code` 随 `check` 退出码 0。

同一条 argv 在证据提交 `1052ff0f7c0499ea803c9a1ca98c8a4631041455` 上再跑一次。退出码 0。`check-pr-size` 变为 215 non-generated lines，因为算进了本证据文件。其余计数与上面相同：617 个源文件，`check-deps` 仍是 526 modules、1641 dependencies，1 个 feature slice。这次再跑发生在该提交已经生成之后，本段是其后补上的说明。

## check-docs

argv：`node tools/check-docs/check.mjs`

证据文件入库前退出码 0，`findings: 0`。本文件定稿后再跑一次，退出码 0，`findings: 0`。
