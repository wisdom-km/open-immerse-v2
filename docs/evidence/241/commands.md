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

## CI `177cac4` 的 node

[node](https://github.com/wisdom-km/open-immerse-v2/actions/runs/46175282719/job/141072467454) 失败。201 个文件里 200 通过、1 失败。1006 条里 1005 通过、1 失败。失败的是 `packages/features/reader/test/ui/reader-screen.test.tsx` 的「focuses the page field when the menu opens it」。页码框已经出现，`document.activeElement` 仍是 `body`。同一 run 的 [desktop-e2e-windows](https://github.com/wisdom-km/open-immerse-v2/actions/runs/46175282719/job/141072467172) 通过，32 条都过。

本地把这条用例连开 20 次，18 次过、2 次同样失败。菜单打开只调用 `setEditing(true)`，焦点在随后的效果里写上。`findByRole("textbox")` 可以在效果之前返回。`efdfb38` 在 `act` 里打开，并用 `waitFor` 等到框就是焦点；句柄还没接上时下一拍再打开。

`efdfb38` 之前在工作树上跑了下面的命令。没有重跑 `pnpm test`、`pnpm run check`，没有启动 Electron。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| 修复后把该用例冷启动 30 次：`corepack pnpm exec vitest run packages/features/reader/test/ui/reader-screen.test.tsx --test-name-pattern "focuses the page field when the menu opens it"` | 0 | 30 次都通过 |
| `corepack pnpm exec vitest run packages/features/reader/test/ui/reader-screen.test.tsx` | 0 | 20 条通过 |
| `corepack pnpm exec eslint packages/features/reader/test/ui/reader-screen.test.tsx --max-warnings 0` | 0 | 无警告 |
| `corepack pnpm exec prettier --check packages/features/reader/test/ui/reader-screen.test.tsx` | 0 | 格式符合 |

## 只打开一次再等焦点

在 `affd7d9` 的工作树上把这条用例改成：`act` 里调用一次 `openGoTo()`，然后 `waitFor` 到 textbox 就是 `document.activeElement`。这一改没有提交，试完已从工作树去掉。没有改 `go-to-page.tsx`。没有启动 Electron。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| 冷启动 30 次：`corepack pnpm exec vitest run packages/features/reader/test/ui/reader-screen.test.tsx --test-name-pattern "focuses the page field when the menu opens it" --retry 0` | 29 次 0，1 次 1 | 失败那次约 1037ms。`Unable to find role="textbox"`。顶栏仍是按钮「转到页码，第 1 / 3 页」。输入框没有留下，焦点也就没有落到它上面 |
| `corepack pnpm exec eslint packages/features/reader/test/ui/reader-screen.test.tsx --max-warnings 0` | 0 | 无警告。跑在未提交的那一改上 |
| `corepack pnpm exec prettier --check packages/features/reader/test/ui/reader-screen.test.tsx` | 0 | 格式符合。跑在未提交的那一改上 |

已在分支上的 `efdfb38` 仍是：在 `waitFor` 里打开，并等到框就是焦点。那一版此前 30 次冷启动都通过。这次单次打开没有替换它。

## 02:42 批准只登记

Wisdom 2026-11-29 02:42 原话「批准为 PR241@ece3d0a 新编 Windows 桌面并做人工对照」写入 `docs/approvals.md`。精确 tip `ece3d0ac44f42eb71e2ef661facc4a76af97ca32` 的 tree 是 `8e4ef4d169b5d95e5930ae91a6e924f5ae2606d1`，与 `git rev-parse ece3d0a^{tree}` 一致。本环境没有新编 Windows 桌面，没有启动 Electron，没有代点或强杀应用，也没有重置 58a860d / 31dba901 的 1/1 构建计数。
