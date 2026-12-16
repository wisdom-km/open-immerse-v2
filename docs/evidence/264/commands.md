# 命令日志

PR #264。实现提交 `d8ed25bb6901bcb5db28d12a5695e3e39140d56d`。基线 official main `a1964e6850dc1183b8328126e68ef2d50e458c32`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`command -v node` 是该路径，`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。git 不是浅克隆，开工时 `git rev-list --count HEAD` 是 181，`git rev-parse --is-shallow-repository` 打印 `false`。磁盘 `/` 可用约 246G，inode 使用约 3%。临时目录是 `/tmp`。没有跑 Python，没有核对 uv。没有再跑 `pnpm install`。

## codegen

argv：`corepack pnpm codegen`

工作树，提交前。退出码 0。打印 `codegen: 1 generators`。

随后 `git diff --stat`：4 个文件，21 行插入，1 行删除。生成文件只有：

- `apps/desktop/src/preload/oi.generated.ts` 增加 1 行：`library.importDropped` 的错误联合加入 `{ readonly code: "cancelled"; readonly retryable: false }`
- `apps/desktop/src/renderer/oi-api.d.ts` 增加 2 行：`OiError<"library.importDropped">` 与该方法签名加入 `"cancelled"`

`apps/desktop/src/main/ipc/registry.generated.ts` 没有差异。注册表条目不含错误码。

## prettier

argv：`corepack pnpm exec prettier --check packages/contracts/src/ipc/library.ts packages/contracts/test/ipc-library.test.ts apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts`

提交前。退出码 0。打印 `All matched files use Prettier code style!`。

## eslint

argv：`corepack pnpm exec eslint packages/contracts/src/ipc/library.ts packages/contracts/test/ipc-library.test.ts --max-warnings 0`

提交前。退出码 0。无输出。

## vitest（契约）第一次

argv：`corepack pnpm exec vitest run packages/contracts/test/ipc-library.test.ts`

提交前。冻结：1 个文件、9 条用例，第一次。

退出码 0。报告 `Test Files  2 passed (2)`，`Tests  18 passed (18)`，`Type Errors  no errors`。

结论 FAIL（RULES §4.1）。冻结的文件数和用例数与报告不符。原因是 `vitest.config.ts` 对 `packages/contracts/**/*.test.ts` 开启 typecheck，同一文件再计一次。这次不写成通过。

## vitest（契约）纠正冻结后

argv：`corepack pnpm exec vitest run packages/contracts/test/ipc-library.test.ts --reporter=verbose`

提交前。冻结：同一路径报 2 个文件（运行加 typecheck）、18 条用例（9 + 9）。这是纠正冻结后的第一次。

退出码 0。verbose 列出 `packages/contracts/test/ipc-library.test.ts` 的 9 条运行用例，以及同一文件带行号的 9 条 typecheck。其中有 `declares cancelled on library.importDropped with the same shape as library.import`。报告 `Test Files  2 passed (2)`，`Tests  18 passed (18)`，`Type Errors  no errors`。失败 0，跳过 0。

先前那次 FAIL 仍保留。这次通过不覆盖它。

## vitest（文献库 handler）

argv：`corepack pnpm exec vitest run packages/features/library/test/adapters/ipc-handlers.test.ts`

提交前。冻结：1 个文件、6 条用例，第一次。本步没有改这个文件。用来确认拖入内部 `cancelled` 仍映射成 `handler_threw`。

退出码 0。报告 `Test Files  1 passed (1)`，`Tests  6 passed (6)`，`Type Errors  no errors`。失败 0，跳过 0。文件数与用例数与冻结一致。

## check

argv：`GATE_BASE=origin/main corepack pnpm run check`

提交 `d8ed25bb6901bcb5db28d12a5695e3e39140d56d` 上跑。该 tip 第一次全量静态门禁。退出码 0。

- `check:format`：All matched files use Prettier code style!
- `lint`：eslint `.` `--max-warnings 0`，无报错
- `typecheck` 与 `typecheck:core`：随整条命令退出码 0
- `check-file-size`：617 个源文件。1 个既有文件超过行数提示：`apps/desktop/src/main/view-menu-gate.ts` 604 行。本 PR 没有改它
- `check-deps`：no dependency violations found（526 modules，1641 dependencies cruised）
- `check-core-tests`：core tests stay on the node project
- 许可证：npm accepted，pip accepted，no runtime model manifest
- `check-one-slice`：0 feature slice(s)
- `check-commits`：subjects match Conventional Commits
- `check-hotspots`：line count only
- `check-pr-size`：22 non-generated lines（"G12"）。脚本只打印
- `codegen`：1 generators。随后 `git diff --exit-code` 随整条命令退出码 0

没有跑全仓 `corepack pnpm test`。没有跑 `workers/parser` 的 pytest。这两项不写成通过。

## 证据提交上的 check 与 check-docs

同一条 check argv 在证据提交 `a67d1b12ed9ae018d108f4743bad4f47776c3fda` 上再跑一次。该 tip 第一次。退出码 0。计数与上面相同，除了 `check-pr-size` 变为 101 non-generated lines，因为算进了本证据文件。617 个源文件，`check-deps` 仍是 526 modules、1641 dependencies，0 个 feature slice。

argv：`node tools/check-docs/check.mjs`

同一提交上，check 之后。退出码 0。`findings: 0`。

这次再跑发生在 `a67d1b1` 已经生成之后。本段是其后补上的说明。补上本段的提交不再把 check 退出码回写进本文件。
