# PR #241 命令记录

测试提交是 `88e09b6`（`docs: 澄清阅读顶栏、画布色和返回文献库`）。父提交 `58a860d41691b04cd485eea4880818028e9fc3f3`（PR #240 tip，tree `5cd077e7ce0bd1589f7154d65ed482d1f39dc6ef`）。本文件是其后的证据提交，没有再跑这些命令。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`GATE_BASE=58a860d41691b04cd485eea4880818028e9fc3f3`。没有启动真实 Electron GUI，没有跑 `vitest.windows-native.config.ts`，没有打 Windows 安装包。没有 `pnpm test:core`（package.json 没有这个脚本）。

## 88e09b6 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm test` | 1 | 201 个文件：198 通过、3 失败。1006 条：1000 通过、3 跳过、3 失败。失败文件是 `tools/check-hotspots/hotspot.test.ts`、`tools/check-one-slice/slice.test.ts`、`tools/codegen/drift.test.ts`，报默认 5 秒超时 |
| `corepack pnpm exec vitest run --testTimeout=30000 tools/check-hotspots/hotspot.test.ts tools/check-one-slice/slice.test.ts tools/codegen/drift.test.ts` | 0 | 3 个文件、6 条通过 |
| `corepack pnpm run check` | 0 | G1 格式、G2 lint、typecheck、G14、G4 只打印、依赖、core 测试归属、许可证、G18 为 1 个 feature slice、提交说明、热点、G12 打印 1096 行、codegen 后工作树干净 |

阅读屏和视图菜单的定向用例在默认超时内通过，包含 `reader-screen`、`view-mode-panes`、`view-mode-empty`、`failed-read-leave`、`go-to-page`、`use-zoom`、`view-menu-mirror`、`view-menu-gate`、`view-menu-handler`、`view-menu-wiring`、`view-menu-lifecycle`、`shell`。

`check-file-size` 打印 `view-menu-gate.ts` 604 行，超过 600 的提示。父提交该文件是 603 行，提示原本就有，脚本退出码仍是 0。

这不是真机 PASS。菜单圆点没有在 Windows 上目视确认。

## CI `44749f1` 的 Windows e2e

[desktop-e2e-windows](https://github.com/wisdom-km/open-immerse-v2/actions/runs/46174685505/job/141070689136) 在 `44749f1` 失败。32 条里 31 条通过。失败的是 `e2e/reader-nav.spec.ts` 的「ctrl wheel enlarges the pdf column and a plain wheel does not」。画布宽度已经变大，窗口缩放仍是 1，标题字号没变。`.oi-reader-zoom` 在那一拍仍是空字符串，和放大前相同。

顶栏上的缩放下拉已去掉。这条用例改读读屏状态。滚轮调用 `zoomIn(true)`，百分比在 `ANNOUNCE_MS`（300）之后才写入。画布在 `setPercent` 后就变宽，所以立刻读文本会读到空。修复提交 `441be0d` 等读屏文本离开放大前的值，再断言普通滚轮不改它。本环境不启动 Electron，这条 Windows e2e 没有在本地重跑。

`441be0d` 上只跑了下面两条，没有重跑 `pnpm test` 或 `pnpm run check`。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec eslint apps/desktop/e2e/reader-nav.spec.ts --max-warnings 0` | 0 | 无警告 |
| `corepack pnpm exec prettier --check apps/desktop/e2e/reader-nav.spec.ts docs/evidence/241/commands.md` | 0 | 格式符合 |
