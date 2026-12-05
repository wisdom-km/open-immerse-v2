# PR #250 命令记录

实现提交是 `4f6ddea98e0b93ee522a87274d5f1f8c2a25dd73`（`feat(settings): 接通设置页、菜单和解析服务密钥`）。父提交 `9c765c3`（执行计划与 2026-12-04 批准）。基线 `509860cf658135ee1ece986fde3e6f31149c7eb9`。本文件是其后的证据提交，没有再跑这些命令。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。pnpm 10.34.9。没有写入真实密钥。测试密钥只用 `oitest_` 前缀。没有把 AC-11 整项标成通过。

## 4f6ddea 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm run check` | 0 | format、lint、typecheck、typecheck:core、依赖、许可证、one-slice（2 个切片，ADR 0013）、commits 都通过。codegen 之后 `git diff` 为空。`check-pr-size` 打印 2462 行，提示 600，不因此失败。`check-file-size` 提示已有的 `view-menu-gate.ts` 604 行，本笔未改该文件 |
| `corepack pnpm test` | 1 | 206 个文件里 203 通过。1029 通过，3 跳过，类型检查无错误。4 个失败都是工具测试在 183 个 worker 下超过 5 秒：`tools/check-commits/message.test.ts`、`tools/check-one-slice/slice.test.ts`、`tools/check-pr-size/limit.test.ts`（其中两例） |
| `corepack pnpm exec vitest run tools/check-commits/message.test.ts tools/check-one-slice/slice.test.ts tools/check-pr-size/limit.test.ts` | 0 | 3 个文件，5 通过。上面的超时不是这三处断言失败 |
| `corepack pnpm run build` | 0 | 工作目录 `apps/desktop`。渲染包 2.3mb |
| `corepack pnpm exec playwright test e2e/parse-degrade-hint.spec.ts e2e/isolation.spec.ts` | 0 | 工作目录 `apps/desktop`，在上面的 build 之后。7 通过（5.7s）。未配置用例点了「去设置」，看到「AI 服务」，再点「返回」 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段、ARCHITECTURE.md 66 段、RULES.md 跨度对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe` |
| `node tools/check-docs/check.mjs` | 0 | findings 0。写入本文件并把 changelog 的 PR 列改成 #250 之后又跑了一次，退出码 0，findings 0。vitest、check、compare 和 playwright 没有再跑 |

更早一次全量 `pnpm test` 曾因 `file-secret-store.ts` import `@oi/kernel` 让 arch-graph 报未记录的 ADP → K。该 import 在 `4f6ddea` 之前已去掉。针对 arch-graph、热点、one-slice、codegen drift 和两个 settings 适配器测试的那次重跑是 7 个文件、31 通过。

Playwright 七行是：

`e2e/isolation.spec.ts` 五例（`window.oi` 含 `settings`、隔离、沙箱、关闭 node integration、web security）

`e2e/parse-degrade-hint.spec.ts:13:1 › shows the unconfigured sentence only in contrast and translation`

`e2e/parse-degrade-hint.spec.ts:59:1 › hides the sentence when the seam is configured or a W7 error`

这不是 Windows 或 macOS 真机，也不是官方 CI 的 `desktop-e2e-windows` 结果。e2e 没有做真实 `safeStorage` 保存。

CI `desktop-e2e-windows` 在 `c829235` 失败：`e2e/reader-nav.spec.ts` 译文空态仍要求「去设置」为 0。未配置时这条链接应当在。随后把期望改成 1 条链接。本机在已有 `dist` 上重跑 `e2e/reader-nav.spec.ts:85` 与 `e2e/parse-degrade-hint.spec.ts`，3 通过。没有重跑全量 `pnpm run check`。

同一检查在 `6f82104` 改在 Desktop unit tests：`shell.test.ts` 的 `beforeAll` 停在 `mock-enter`，20 秒到点。本机重跑该文件 4 通过（517ms）。钩子时限改为 60 秒，沿用该文件已有的安装预算说明。`657daec` 上 6 项 CI 通过。

2026-12-05 01:12 批准的布局修复：设置字段改成一行一个，`TextField` / `SecretField` / `SettingsRow` 用高 28 和 1px `--oi-line-strong`，「保存」用系统强调色。`vitest` 的 `settings-screen.test.tsx` 6 通过。重新打包渲染进程后，`e2e/parse-degrade-hint.spec.ts:13` 通过，并量到 6 行互不重叠、输入高度达标、主按钮底色与页面底色不同。没有重跑全量 `pnpm run check`。AC-11 整项仍不标通过。
