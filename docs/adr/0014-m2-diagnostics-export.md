# 0014 诊断导出同一次交付设置页与诊断切片

状态：采纳。日期：2026-12-05（Asia/Shanghai）。决定人：Wisdom。

本页只记录这一次已批准的跨切片交付。不改 RULES 的「一个 PR 一个切片」作为以后的默认，不把 AC-11 整项标成通过，不合入 PR #238，不发版。批准原文在 [approvals.md](../approvals.md) 2026-12-05 16:55 与 17:10。来源：[Issue #251](https://github.com/wisdom-km/open-immerse-v2/issues/251)、[#174 评论 7435260771](https://github.com/wisdom-km/open-immerse-v2/issues/174#issuecomment-7435260771)、[#174 评论 7435465080](https://github.com/wisdom-km/open-immerse-v2/issues/174#issuecomment-7435465080)、[#75 评论 7435465741](https://github.com/wisdom-km/open-immerse-v2/issues/75#issuecomment-7435465741)。

## 背景

诊断包导出的界面在设置 › 关于 › 问题诊断。脱敏和导出用例在 `diagnostics`。G18 只数 `packages/features/<切片>/src/`。设置不能 import diagnostics 的 UI，diagnostics 也不能把页面塞进设置的内部。帮助菜单和错误页的入口、AC-83 的保留量控件都不在这一次。

## 选项

1. 先合 diagnostics 的契约和脱敏，再合设置页。中间态是通道还没有页面，或页面还没有命令。
2. 把页面放进 `diagnostics/src/ui`，让设置去 import 它。这违反切片不能互引内部。
3. 按已批准的一条路径，在同一个 PR 里暴露诊断命令、写出脱敏和导出，并把「关于 › 问题诊断」放在现有设置屏。用本页说明这次为什么跨两个切片。

## 决定

取第 3 条。范围只包括 Issue #251 和 17:10 批准的设置 › 关于 › 问题诊断：导出、包含 / 不包含、调试开关、关闭前确认、日志位置、清空日志。

- 渲染进程不拿绝对路径。密钥不进包、日志、响应或仓库。
- 关调试的确认按 DESIGN §4.5.6。默认焦点是「保留」。只有「删除调试日志」才让 `deleteFiles` 为 true。
- 不改 DESIGN.md，不加 AC-83 控件，不加帮助菜单或错误页入口。
- 不把 AC-11 整项标成通过，不合入 PR #238，不发版。

## 后果

- 这一次 G18 因本页放行 `settings` 与 `diagnostics`。desktop、contracts 与文档不计入切片数。
- 没有本页的后续 PR 仍然一个切片。
- ARCH 目录树里 diagnostics 仍标着「计划中」。改那一行会动字节冻结的 `docs/arch/03.md`。目录先落地，树的那一行留到单独的规格修订。
