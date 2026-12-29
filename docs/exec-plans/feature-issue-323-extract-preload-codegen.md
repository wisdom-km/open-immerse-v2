# 执行计划

Issue #323 任务 1：把 PDF 提取 IPC 通道收入契约生成的 preload。本任务跨 `packages/contracts` 与 `apps/desktop` 的 preload / renderer / main 装配，按 [RULES.md](../../RULES.md) §2 写本计划。基线 `main@1e0d6a8848ce2e45e09a3284446c962ec5b42be3`。分支 `feature/issue-323-extract-preload-codegen`。

关联：[Issue #323](https://github.com/wisdom-km/open-immerse-v2/issues/323)、[Issue #288](https://github.com/wisdom-km/open-immerse-v2/issues/288)。PRD 没有单独对应本通道的 AC。相关验收是 AC-21、AC-67、AC-100。本任务不改 UI。

批准：Wisdom 于 2026-12-29 20:49 Asia/Shanghai（卡片 `t4254s23407`）批准 Issue #323 规格与 Loom 原则检查。本基线上的 [docs/approvals.md](../approvals.md) 尚未收录该行；本计划按任务说明中的批准开工，不在本 PR 补写台账。

本任务受 UI 与业务核心解耦约束：ARCHITECTURE.md §2.1 与 RULES.md §8。改 UI 不得改变核心行为，也不得让核心测试失败；seam 不够用时先停下来说明缺什么。任务类型：seam 变更。涉及切片：desktop 提取宿主与 `packages/contracts` 的 `pdfExtract` 契约。不改 `packages/features/**`。

## 现状理解

- 已有行为：`packages/contracts/src/ipc/pdf-extract.ts` 已定义 `pdfExtract.onExtractPage`（event）与 `pdfExtract.submitPageExtract`（command，幂等）。两条都是 `expose: false`。成功提交体只带 `assetId`，schema 拒绝 `bytes`、`dataUrl` 与带斜杠的路径。codegen 只把 `expose: true` 写入 `apps/desktop/src/preload/oi.generated.ts`、`apps/desktop/src/renderer/oi-api.d.ts` 与 `apps/desktop/src/main/ipc/registry.generated.ts`。因此 `window.oi` 上没有 `pdfExtract`。`apps/desktop/src/preload/index.ts` 手写 `window.oiExtract.subscribeExtractPage` 与 `submitPageExtract`，并继续暴露页图 4 个方法。`apps/desktop/src/renderer/pdf-extract/start-extract-host.ts` 从 `window.oiExtract` 订阅与提交。main 经 `internal-ipc-wiring.ts` 单独 `ipcMain.handle("pdfExtract.submitPageExtract")`，因为该命令不在生成注册表里。`extract-events.ts` 仍用 `webContents.send("pdfExtract.onExtractPage")` 发请求，并用 `executeJavaScript` 调 `window.oiExtract.readPageImage` 拉页图字节。
- 相关的节：[docs/arch/09.md](../arch/09.md)（preload 由契约生成，不手写；大数据不过 IPC，只传 `assetId`）；[docs/arch/02-04.md](../arch/02-04.md)（seam 只传普通数据；renderer 只用 `pure.ts` 与 `window.oi`）；[docs/arch/02-01.md](../arch/02-01.md) 与 [RULES.md](../../RULES.md) §8；N-09 不手改生成文件；AC-67 不放宽 CSP、不新增 `file://`。
- 还没做的部分：任务 1 只回收「提取请求 / 提交结果」这两条手写通道。页图 `registerPageImage` / `readPageImage` / `dropPageImage` / `clearPageImages` 与 main 的 `executeJavaScript` 拉字节留给任务 2 的 MessagePort。不改 `ing_document_page_counts`、`ing_page_facts`、`packages/features/ingest/**`。不改 DESIGN、设计原则、环境安装文件。

## 伴生清单（RULES §4.1 第 5 条）

改 `expose` 与生成 preload 之前，断言这份接口的文件：

| 文件 | 现在断言什么 | 本任务 |
| --- | --- | --- |
| `packages/contracts/test/ipc-pdf-extract.test.ts` | 两条都 `expose: false`；成功体拒绝 bytes / dataUrl / 路径 | 改为 `expose: true`；补拒 `filePath` |
| `apps/desktop/test/oi-keys.test.ts` | `window.oi` 无 `pdfExtract`，键路径 43 条 | 列入 `pdfExtract.onExtractPage` 与 `pdfExtract.submitPageExtract` |
| `apps/desktop/test/reading-command-surface.test.ts` | 两条在 hidden；`Window["oi"]` 无 `pdfExtract` | 移入 exposed，补类型 |
| `apps/desktop/test/ipc-router.test.ts` | 注册表通道清单不含 pdfExtract | 按生成结果插入两条 |
| `apps/desktop/test/ipc-production-assembly.test.ts` | 生产 handler 表覆盖注册表 | 补 `pdfExtract.submitPageExtract` |
| `apps/desktop/test/composition-root-wiring.test.ts` | 装配后 handle 含该命令且不重复 | 保持；内部接线不得再 handle 一次 |
| `apps/desktop/test/preload-bundle.test.ts` | 打包后仍暴露 `oi` 与 `oiExtract` | 页图桥仍在，断言保持 |
| `apps/desktop/e2e/isolation.spec.ts` | `pdfExtract` 为 false | 改为 true，键名列表加入 `pdfExtract` |
| `apps/desktop/src/main/internal-ipc-wiring.ts` | 内部 handle 该命令 | 从内部通道表拿掉，改由生成 router 注册 |
| `apps/desktop/src/main/reading-pipeline-wiring.ts` | 仅 `ports !== null` 时登记 handler | 始终登记，避免暴露后缺 handler 导致 router 启动失败 |
| `apps/desktop/src/renderer/pdf-extract/extract-bridge.ts` | 注释写 expose 为 false | 只改这句注释 |

不改：`extract-events.ts` 的页图拉取、`page-image-vault.ts`、CSP、`packages/features/ingest/**`。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 第一笔提交只含本计划 | `8799c76` | 本文件 |
| 2 | 契约两条改为 `expose: true`，注释写明内部提取宿主通道；更新契约测试 | `dec3704` | `packages/contracts/test/ipc-pdf-extract.test.ts` |
| 3 | `pnpm run codegen` 更新三份生成物，不手改 | `dec3704`；随后 `pnpm run codegen && git diff --exit-code` 为 0 | 三份生成物 |
| 4 | `start-extract-host.ts` 改走 `window.oi.pdfExtract`；preload 删除手写订阅与提交 | `81fb2bc`、`621d721` | `start-extract-host.ts`、`preload/index.ts` |
| 5 | 内部 IPC 不再重复 handle；ports 为空时仍登记 submit handler | `81fb2bc` | `internal-ipc-wiring.ts`、`reading-pipeline-wiring.ts` |
| 6 | 更新上表测试；跑 `pnpm run check` 与 contracts / preload / pdf-extract 定向测试 | 于 `a1a3a04`：`pnpm run check` 退出码 0；定向 vitest 通过。全仓第一次 1 条超时失败，失败项重跑通过 | `docs/evidence/331/commands.md` |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 批准 Issue #323 规格与 Loom 原则检查，启动任务 1 | 任务说明所记 Wisdom 批准，卡片 `t4254s23407` | 2026-12-29 20:49 | Wisdom |
| 本 PR 只回收提取请求与提交结果两条通道 | 任务 2 才改页图二进制传输；提前改会与后续 MessagePort 冲突 | 2026-12-29 | 任务说明 |
| 暴露后由生成 router 注册 `pdfExtract.submitPageExtract`，内部接线不再 handle 同一通道 | `ipcMain.handle` 同一通道两次会在启动时失败；`composition-root-wiring` 已断言 handle 不重复 | 2026-12-29 | 现有装配机制 |
| `readingPipelineCommandHandlers` 在 `ports === null` 时仍登记 submit handler | 暴露后 `registerIpcRouter` 要求注册表里每条 command 都有 handler | 2026-12-29 | 现有 router 机制 |
| 不改规格正文与 `docs/approvals.md` | 任务未要求改规格；批准行由收到批准的 bot 登记 | 2026-12-29 | RULES §7、approvals 文首 |

## 证据链接

- `docs/evidence/331/commands.md`

## 自检

- [x] 影响 arch / prd 吗？这次不改 arch / prd 正文。`docs/arch/04-01.md` 仍写翻译通道开放、未写 pdfExtract 已开放；本任务不改规格。

## 不做

- 不改页图 4 个方法与 `executeJavaScript` 拉字节。
- 不放宽 CSP，不新增 `file://`，不改 UI / 文案 / 样式。
- 不改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`、`.cursor/environment.json`、`.cursor/install.sh`。
- 不触碰 PR #238，不关闭 Issue #28、#288、#323。
- 不 force push，不 rebase 已推送提交，不删远程分支，不合入，不把 Draft 标成 Ready。
