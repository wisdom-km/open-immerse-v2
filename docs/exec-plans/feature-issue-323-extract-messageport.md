# 执行计划

Issue #323 任务 2：用 MessagePort 回收页图二进制传输，移除手写 `window.oiExtract` 与主进程 `executeJavaScript` 拉页图。本任务跨 `apps/desktop` 的 preload / renderer / main 装配，按 [RULES.md](../../RULES.md) §2 写本计划。基线 `main@ba4c70bae86ab88f6215551d92ff2389ccd99234`（PR #331 已合入）。分支 `feature/issue-323-extract-messageport`。

关联：[Issue #323](https://github.com/wisdom-km/open-immerse-v2/issues/323)、[Issue #288](https://github.com/wisdom-km/open-immerse-v2/issues/288)。PRD 没有单独对应本通道的 AC。相关验收是 AC-21、AC-35、AC-67、AC-100。本任务不改 UI。

批准：Wisdom 于 2026-12-29 20:49 Asia/Shanghai（卡片 `t4254s23407`）批准 Issue #323 规格与 Loom 原则检查。Wisdom 于 2026-12-29 21:30 Asia/Shanghai（卡片 `t4258s23436`）批准合入 PR #331 后立即启动任务 2。本基线上的 [docs/approvals.md](../approvals.md) 尚未收录这两行；本计划按任务说明中的批准开工，不在本 PR 补写台账。

本任务受 UI 与业务核心解耦约束：ARCHITECTURE.md §2.1 与 RULES.md §8。改 UI 不得改变核心行为，也不得让核心测试失败；seam 不够用时先停下来说明缺什么。任务类型：seam 变更。涉及切片：desktop 提取宿主。不改 `packages/features/**`，不改 `packages/contracts`。

## 现状理解

- 已有行为：任务 1 已把 `pdfExtract.onExtractPage` 与 `pdfExtract.submitPageExtract` 收入契约生成的 `window.oi.pdfExtract`。成功提交体只带 `assetId`，schema 与 `extract-host.ts` 继续拒绝 `bytes`、`dataUrl`、`path`、`filePath`。页图仍走临时桥：`apps/desktop/src/preload/index.ts` 手写 `window.oiExtract` 的 `registerPageImage` / `readPageImage` / `dropPageImage` / `clearPageImages`；页图字节存在 preload 的 `page-image-vault.ts`（最多 8 张、合计 32 MiB）。`start-extract-host.ts` 经 `window.oiExtract` 登记字节。`extract-events.ts` 用 `webContents.executeJavaScript("window.oiExtract.readPageImage(...)")` 把字节拉回 main；拉不到时 `extract-host.ts` 将该页结成 `rejected`。窗口基线是 `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`。
- 相关的节：[docs/arch/09.md](../arch/09.md)（preload 由契约生成；大数据不过 IPC，只传 `assetId`；`oi-asset://` 只允许 renderer 向 main GET/HEAD 取已登记资产）；[docs/arch/02-04.md](../arch/02-04.md)（seam 只传普通数据；大数据不过 seam）；[docs/arch/01.md](../arch/01.md)（preload 不暴露 `ipcRenderer`）；[docs/arch/02-01.md](../arch/02-01.md) 与 [RULES.md](../../RULES.md) §8；AC-67 不放宽 CSP、不新增 `file://`。
- 还没做的部分：任务 2 用受控 MessagePort 把页图 `Uint8Array` 从 renderer 送到 main，vault 改由 main 持有，删除 `window.oiExtract` 与页图路径上的 `executeJavaScript`。不改 `ing_document_page_counts`、`ing_page_facts`、`packages/features/ingest/**`。不改 DESIGN、设计原则、环境安装文件。

## 硬前置实证

正式改造前，在独立 Electron 窗口复现生产安全基线：`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`。路径：main `MessageChannelMain` → `webContents.postMessage` → sandbox preload `ipcRenderer` 收 port → `window.postMessage` 把 port 交给 renderer → renderer 经 port 发送 1 MiB `Uint8Array`。结果：main 收到 `Uint8Array`，长度 1048576，首四字节 `137,80,78,71`；同时 `ipcRenderer.invoke("pdfExtract.submitPageExtract")` 的载荷只有普通字段与 `assetId`，不含 `bytes` / `dataUrl` / `path` / `filePath`。Electron 45.2.1。结论：sandbox 下 MessagePort 能满足页图二进制传输，可以开工。未退回 `executeJavaScript`，未放宽 sandbox / contextIsolation / CSP。

## 端口建立与生命周期

1. 通道名 `pdfExtract.pageImagePort`。这不是 schema IPC 命令，不把 MessagePort 或页图字节放进 `submitPageExtract`。
2. main 在窗口 `did-finish-load`（含重载）时新建 `MessageChannelMain`，`port1` 留在 main，`port2` 经 `webContents.postMessage` 交给该窗口。发送方仍只接受本应用窗口。
3. sandbox preload 用 `ipcRenderer.on` 收 port，立刻 `window.postMessage` 把 port 转给 renderer。preload 不把 port 或页图 API 挂到 `window`。为避免 `did-finish-load` 与 renderer 监听之间的竞态，preload 暂存尚未取走的 port；renderer 发 `pdfExtract.pageImagePort.ready` 后再交付。
4. renderer 提取宿主拿到 port 后，经 port 做 `register` / `drop` / `clear`。`register` 把 `Uint8Array` 送到 main，main 写入 vault 并回 `assetId`。随后 `submitPageExtract` 仍只带这个 `assetId`。
5. `extract-host.ts` 在提交成功后调用 `pullPageImage(assetId)`：main 从自己的 vault 读取并立即删除（one-shot）。未知或非法 `assetId` 返回 `undefined`，该页结成 `rejected`。
6. 容量上限保持最多 8 张、合计 32 MiB；单张超限拒绝登记。页面重载、窗口关闭、宿主 `close` 时关闭 port 并清空 vault，不泄漏。
7. 不使用 `oi-asset://`（方向相反）。不把原始字节、dataUrl、path 塞回 `submitPageExtract`。不新增 UI 文案、空态或弹窗。

## 伴生清单（RULES §4.1 第 5 条）

| 文件 | 现在断言什么 | 本任务 |
| --- | --- | --- |
| `apps/desktop/src/preload/index.ts` | 暴露 `oi` 与手写 `oiExtract` | 只暴露生成的 `oi`；转发 MessagePort |
| `apps/desktop/src/preload/page-image-vault.ts` | preload 持有页图 | 迁到 main |
| `apps/desktop/src/main/extract-events.ts` | `executeJavaScript` 调 `readPageImage` | 从 main vault one-shot 读取 |
| `apps/desktop/src/renderer/pdf-extract/start-extract-host.ts` | 依赖 `window.oiExtract` | 等 MessagePort，经 port 登记页图 |
| `apps/desktop/src/renderer/main.tsx` | 同步 `startExtractHost` | 接住异步启动与 dispose |
| `apps/desktop/test/preload-bundle.test.ts` | 打包后仍暴露 `oiExtract` | 断言不再暴露 `oiExtract`，仍内联兄弟模块 |
| `apps/desktop/e2e/isolation.spec.ts` | `window.oi` 含 `pdfExtract` | 断言没有 `oiExtract` |
| `apps/desktop/test/page-image-vault.test.ts` | preload vault 上限与删除 | 改测 main vault |
| `apps/desktop/test/main/reading-production-loop.test.ts` 等 | 假窗口 `executeJavaScript` 返回页图字节 | 假窗口经 MessagePort 把字节登记进 main vault |
| `packages/contracts/test/ipc-pdf-extract.test.ts` | 成功体拒绝 bytes / dataUrl / path / filePath | 保持 |

不改：CSP 字面量、`window-preferences.ts`、`packages/features/ingest/**`、`page-count-resolver.ts`、DESIGN。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 硬前置：sandbox 窗口 MessagePort 传送 `Uint8Array` | 通过。Electron 45.2.1，1 MiB 字节到达 main，submit 载荷无 bytes | `/opt/cursor/artifacts/messageport-sandbox-proof.log` |
| 2 | 第一笔提交只含本计划 | 已提交 `f43ffee` | 本文件 |
| 3 | vault 迁到 main；建立 MessagePort 登记 / 读取 / 清理 | vault 在 `apps/desktop/src/main/page-image-vault.ts`；`page-image-host.ts` 用 `MessageChannelMain` 把 port 交给窗口 | `apps/desktop/test/main/page-image-host.test.ts`、`extract-events.test.ts` |
| 4 | 删除 `window.oiExtract` 与页图路径 `executeJavaScript` | preload 只暴露 `oi` 并转发 port；`extract-events.ts` 从 main vault one-shot 读取 | 生产源码无 `oiExtract`；页图路径无 `executeJavaScript` |
| 5 | 更新单测、preload bundle、isolation e2e、提取闭环假窗口 | 假窗口经 MessagePort 登记后再提交真实 `assetId` | 定向测试与 `e2e/isolation.spec.ts` |
| 6 | 跑 `pnpm run check` 与定向测试 | `pnpm run check` 退出码 0（tip `d194840`）。定向 vitest 11 files / 73 tests 通过。isolation e2e 5 passed。desktop build 退出码 0 | `/opt/cursor/artifacts/targeted-tests.log`、`isolation-e2e.log` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 批准 Issue #323 规格与 Loom 原则检查 | 任务说明所记 Wisdom 批准，卡片 `t4254s23407` | 2026-12-29 20:49 | Wisdom |
| 批准合入 PR #331 后立即启动任务 2 | 任务说明所记 Wisdom 批准，卡片 `t4258s23436` | 2026-12-29 21:30 | Wisdom |
| 页图字节经 MessagePort 在 register 时推到 main，vault 改由 main 持有 | 硬前置已证明 sandbox 下可传 `Uint8Array`；`pullPageImage` 不再进入 renderer；`submitPageExtract` 仍只带 `assetId` | 2026-12-29 | 本计划 |
| 不把 MessagePort 做成新的 schema IPC 命令，也不新增 `window` 全局 | 任务允许最小受控边界；ARCHITECTURE §9 要求 preload 不暴露任意通道；避免再手写 `window.oiExtract` | 2026-12-29 | 本计划 |
| 不改规格正文与 `docs/approvals.md` | 任务未要求改规格；批准行由收到批准的 bot 登记 | 2026-12-29 | RULES §7、approvals 文首 |

## 证据链接

- `docs/evidence/<PR号>/`：开 PR 后补
- 硬前置日志：`/opt/cursor/artifacts/messageport-sandbox-proof.log`
- 定向测试：`/opt/cursor/artifacts/targeted-tests.log`
- isolation e2e：`/opt/cursor/artifacts/isolation-e2e.log`

## 自检

- [ ] 影响 arch / prd 吗？这次不改 arch / prd 正文。§2.4 / §9 仍写大数据只传 `assetId`、经 `oi-asset://` 取用；本任务页图方向是 renderer → main，不能走该协议，也不把字节放进 seam。

## 不做

- 不使用 `oi-asset://` 上传页图。
- 不把页图字节、dataUrl、path 放进 `submitPageExtract`。
- 不放宽 CSP，不新增 `file://`，不改 `sandbox` / `contextIsolation` / `nodeIntegration`。
- 不改 UI / 文案 / 样式。
- 不改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`、`.cursor/environment.json`、`.cursor/install.sh`。
- 不触碰 `packages/features/ingest/**`、`page-count-resolver.ts`、`ing_document_page_counts`、`ing_page_facts`。
- 不触碰 PR #238，不关闭 Issue #28、#288、#323。
- 不 force push，不 rebase 已推送提交，不删远程分支，不合入，不把 Draft 标成 Ready。
