# 执行计划

超过 300 行，或跨模块，才复制本模板。跨模块指改动落到多于一个切片，或同时落到 TS 与 worker（[ARCHITECTURE.md](../../ARCHITECTURE.md) §4.2）。复制为 `docs/exec-plans/<分支名>.md`。第一笔提交只有该文件。Forge 审查通过之前不写实现。小任务不用本模板，在 PR 描述写三行现状理解。

计划必须自包含：只读这一份文件就能接手，不依赖聊天记录。引用规格时写节号并链接到文件。目录用途、命名和何时必写见 [README.md](README.md)。

本文件是 `feature/m2-diag-export-251` 的计划。基线是 main `4ee70480ef0487675459da9665d4313efa0d563b`。Wisdom 2026-12-05 17:10 已批准按本计划开工。RULES 写「Forge 审查通过之前不写实现」。这次用户指令是同一会话里写完并开 Draft，用户指示优先于该句。PR 里写明这个冲突，不把它说成 Forge 已经审过计划。

## 现状理解

实现的 agent 写。Forge 改正这一节。写仓库里已有的行为、相关的节、还没做的部分。

- 产品是英文学术 PDF 的中文对照阅读。本笔是 M2 诊断包导出，不是公式重绘，不做订阅。
- 设置页现在只有「AI 服务」（`packages/features/settings/src/ui/settings-screen.tsx`）。没有「关于」，没有导出。
- `Logger.setDebugMode` / `clearDebugLogs` 已在 `packages/kernel/src/logger.ts`。文件日志在 `packages/platform-node/src/logging/file-logger.ts`。调试默认关。调试日志最多 7 天、50 MB，先到先清。进程里只有 composition-root 创建的那一个 logger。调试开关不落盘，重启后回到关。
- 落盘脱敏在 `packages/platform-node/src/logging/value-guard.ts` 的 `guardDiagRecord`。没有 `diagnostics/domain/redaction-rules.ts`。domain 不能 import `platform-node`，所以导出包的规则写在 ARCH 点名的那个文件里，标记与 `value-guard` 的 `scrubToken` 相同。适配器读日志时先走 `guardDiagRecord`。密钥打成 `[redacted]`，不哈希。正文、译文、提示词只留长度和 sha256。
- 产品日志在应用数据目录的 `diagnostics/`。调试日志在 `debug/`。长期诊断包默认不收调试日志（[docs/arch/11.md](../arch/11.md)）。
- `window.oi` 现有根键是 `ingest`、`library`、`parsing`、`settings`、`shell`。没有诊断命令，也没有 `showSaveDialog` 或 reveal-in-folder。`docs/arch/09-01.md` 的 `shell.revealItem` 尚未实现。本笔在 `diagnostics.*` 下加小 seam，不把绝对路径交给渲染进程。
- 仓库没有 ui-kit 的 Switch、Dialog、StatusLine、Button。设置页用本地控件和 `apps/desktop/src/renderer/settings.css` 已有令牌。不新建 ui-kit，不改 DESIGN。
- AC-83 的保留天数和体积控件、帮助菜单和错误页的导出入口，都不在本笔。不把 AC-11 整项标通过。不合入 PR #238，不发版。
- G18 一个 PR 只改一个 `packages/features/*/src/`。设置页必须留在 `settings`（切片不能互引 UI）。脱敏和导出在 `diagnostics`。用 ADR 0014 说明这一次为什么两个切片一起交，不改以后的默认。ARCH 目录树仍写 diagnostics「计划中」。目录可以先有；改那一行会动字节冻结的 `docs/arch/03.md`。本笔不改那一行，在 PR 里报告。

## 计划 / 实际

计划列在开工前填。实际列与证据在做完后填。

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 本计划作为第一笔提交 | 已提交，只有这一份计划 | 本分支第一笔 |
| 2 | ADR 0014：这一次 `settings` 与 `diagnostics` 一起交。页面在设置，规则和用例在 diagnostics。不改以后的一切片默认 | 已写 `docs/adr/0014-m2-diagnostics-export.md` | ADR 0014 |
| 3 | 契约 `diagnostics.getState`、`setDebugMode`、`clearDebugLogs`、`exportPack`、`revealLogs`，全部 `expose: true`。codegen 三件生成物。响应不带绝对路径。保存取消是 `{ cancelled: true }`，不是错误 | 已接上，codegen 已跑 | `packages/contracts/src/ipc/diagnostics.ts` |
| 4 | `diagnostics/domain/redaction-rules.ts` 组装包：版本与平台摘要、设置状态（无密钥）、计数、错误码、阶段耗时、正文/译文/提示词的长度和 sha256。写出前再扫一遍，命中密钥标记就不写文件 | 已写。标记与 value-guard 的 scrubToken 对齐，适配器另跑 guardDiagRecord | 导出用例测试 |
| 5 | 适配器读产品日志，先 `guardDiagRecord`。调试目录不读。`setDebugMode` 原样把 `deleteFiles` 交给现有 logger。关调试的确认在 UI，不在适配器里偷偷删 | 已接上同一个 file logger | 适配器测试 |
| 6 | 设置左导航只保留「AI 服务」并加上「关于」。关于里只有问题诊断：导出、包含/不包含两行、调试开关、关调试确认（默认焦点「保留」，危险「删除调试日志」）、日志位置和平台文案、清空日志确认。行内 `role=status`。没有预览，没有 toast | 已写在设置 UI。仓库没有 ui-kit，用本地按钮、开关和对话框 | 设置 UI 测试 |
| 7 | 主进程把 composition-root 的同一个 logger 交进去。保存对话框和 `showItemInFolder` 只在 main。渲染进程只拿到文件名、「调试日志」和「在访达中显示 / 在资源管理器中显示 / 在文件管理器中显示」 | 已接。没建调试目录时 reveal 返回 not_found | `diagnostic-host.ts` |
| 8 | 测试：契约、脱敏包（AC-09、AC-10）、`deleteFiles` 只有用户选删除才为 true、Esc 不删且调试保持开、设置页导航。不宣称真机或 DESIGN 视觉通过 | 定向测试已过。全库 check 记在证据里 | 证据目录 |
| 9 | `docs/approvals.md` 只追加：2026-12-05 14:51 合入批准（若表内没有）、16:55 路径批准、17:10 范围批准。不改旧行。页脚计数跟着加 | 另一次提交追加这三行 | `docs/approvals.md` |

## 决策记录（Decision Log）

只记会影响后续的决定。Wisdom 的决定写原话，并链到 [docs/approvals.md](../approvals.md) 对应行。Forge 的排序标「Forge 排序，非业主决定」。

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 「按推荐：先走诊断导出，让 Loom 对照 DESIGN 做原则与放置检查（只加设置 › 关于 › 问题诊断，不做完 E03）；检查后再定范围并开工。不进入 Markdown 或 M3，不合入 #238，不发版，不把 AC-11 整项标通过」 | 路径。见台账 2026-12-05 16:55 | 2026-12-05 16:55 | Wisdom |
| 「按推荐：纳入 #75（与调试开关同屏，关调试必须带确认）」 | 关调试用应用内确认，不用 Issue #75 旧文的系统对话框 | 2026-12-05 17:10 | Wisdom |
| 「按推荐：后置帮助菜单与错误页入口，本笔只做设置 › 关于 › 问题诊断」 | 入口只在这一页 | 2026-12-05 17:10 | Wisdom |
| 「按推荐：后置 AC-83 保留量控件，本笔不改 DESIGN 即开工」 | 不改 DESIGN.md，不加保留天数或体积控件 | 2026-12-05 17:10 | Wisdom |
| 确认框按 DESIGN §4.5.6 / R13 / UIX-15：次按钮「保留」默认焦点，危险按钮「删除调试日志」 | 17:10 批准写明不以 Issue #75 旧文为准 | 2026-12-05 17:10 | Wisdom |
| 包含 / 不包含用 Loom 按 ARCH 与 AC-09、AC-10 拟的两句 | 17:10 批准采纳该草案 | 2026-12-05 17:10 | Wisdom |

## 证据链接

- `docs/evidence/<PR号>/`：实现提交之后补命令和退出码。不把真机走查写成通过。

## 自检

- [x] 影响 arch / prd 吗？影响就在同一个 PR 里更新。本笔加 ADR 0014 和规格变更记录。不改 `docs/arch/03.md` 的「计划中」（字节冻结），不改 DESIGN，不把 AC-11 整项标通过。冲突写在 PR。
