# PR #252 命令记录

实现提交是 `41e1fcf`（`feat(diagnostics): export a redacted diagnostic pack from settings`）。台账是 `655a00d`。适配器改回已画出的依赖边是 `d475eee731ecde5654a954c6d77ad46132ff171e`。计划是 `56d4c53`。基线 `4ee70480ef0487675459da9665d4313efa0d563b`。本文件是其后的证据提交，没有再跑 `pnpm run check` 和全量 `pnpm test`。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。pnpm 10.34.9。没有写入真实密钥。测试密钥只用 `oitest_` 前缀。没有把 AC-11 整项标成通过。没有真机，也没有 DESIGN 视觉通过。

## d475eee 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm run check` | 0 | format、lint、typecheck、typecheck:core、依赖、许可证、one-slice（2 个切片，ADR 0014）、commits 都通过。codegen 之后 `git diff` 为空。`check-pr-size` 打印 2949 行，提示 600，不因此失败。`check-file-size` 提示已有的 `view-menu-gate.ts` 604 行，本笔未改该文件 |
| `corepack pnpm test` | 1 | 212 个文件里 208 通过。1049 通过，3 跳过，5 个失败。类型检查无错误。失败都是工具自测在 188 个 worker 下超过 5 秒 |
| `corepack pnpm exec vitest run --testTimeout 60000 tools/check-pr-size/limit.test.ts tools/check-commits/message.test.ts tools/check-hotspots/hotspot.test.ts tools/check-one-slice/slice.test.ts` | 0 | 4 个文件，9 通过。上面的超时不是断言失败 |
| `corepack pnpm run build` | 0 | 工作目录 `apps/desktop`。渲染包 2.4mb |
| `corepack pnpm exec playwright test e2e/isolation.spec.ts` | 0 | 工作目录 `apps/desktop`，在上面的 build 之后。5 通过（2.8s）。`window.oi` 根键含 `diagnostics`。这不是设置页点选，也不是 Windows 或 macOS 真机 |

更早一次全量 `pnpm test`（`655a00d`，适配器仍直接 import contracts 和 kernel）退出码 1。arch-graph 报未画出的 ADP → C、ADP → K。同一次还有工具自测超时。`d475eee` 去掉这两处 import 之后，全量里的 arch-graph 通过。

build 之前曾直接跑过一次 `playwright test e2e/isolation.spec.ts`，退出码 1，原因是 `dist/main/index.js` 还不存在。build 之后的那一次是上面的 5 通过。

Windows CI `desktop-e2e-windows` 在 `c694d99` 失败：`e2e/parse-degrade-hint.spec.ts` 仍要求设置导航只有 1 个按钮。本笔左导航是「AI 服务」和「关于」，断言改为这两个名字，共 2 个。本机在已有 `dist` 上重跑 `e2e/parse-degrade-hint.spec.ts`，2 通过（3.3s）。点了「去设置」，看到「AI 服务」标题和「关于」。没有重跑全量 `pnpm run check`。

2026-12-06 01:47 只修两处，叠在冻结 tip `ac73629` 之后。揭示按钮移出 7.5rem 的标签列，单行显示，与「清空日志…」隔开 12px。不包含行改为以「绝对路径。」结尾。`vitest run` 设置 UI 两个文件 13 通过。没有跑 Windows 构建，也没有把 CI 绿当成真机通过。
