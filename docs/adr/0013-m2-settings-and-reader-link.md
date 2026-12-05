# 0013 设置与密钥最小路径同一次交付

状态：采纳。日期：2026-12-04（Asia/Shanghai）。决定人：Wisdom。

本页只记录这一次已批准的跨切片交付。不改 RULES 的「一个 PR 一个切片」作为以后的默认，不改 AC-11 的通过状态，不合入 PR #238，不发版。批准原文在 [approvals.md](../approvals.md) 2026-12-04 20:28 两行。来源：[Issue #249](https://github.com/wisdom-km/open-immerse-v2/issues/249)、[#174 评论 7411505025](https://github.com/wisdom-km/open-immerse-v2/issues/174#issuecomment-7411505025)、[#238 评论 7411506157](https://github.com/wisdom-km/open-immerse-v2/pull/238#issuecomment-7411506157)。

## 背景

`settings.saveParseService` 与 `settings.getParseServiceStatus` 已经有契约，`expose` 为 false。生产密钥端口固定不可用。对照和译文空态在 `unconfigured` 时只有「解析服务尚未配置。」，没有入口。

把 `expose` 先单独合入，渲染进程会有通道而主进程没有 handler。只做设置页、不改空态链接，则 6-1 A 没有落点。只改链接、不暴露保存，则链接打开的页面不能保存。G18 只数 `packages/features/<切片>/src/`。设置页在 `settings`，空态链接在 `reader`。

## 选项

1. 先合契约 PR，再合 settings，再合 reader 链接。
2. 把空态链接挪到 desktop 渲染进程，让 diff 只碰到 `settings/src`。
3. 按已批准的一条用户路径，在同一个 PR 里暴露这两条命令、接上密钥端口、做出设置页，并在 reader 空态加上「去设置」。用本页说明这次为什么跨两个切片。

## 决定

取第 3 条。范围只包括 Issue #249 点名的设置外壳、「AI 服务」表单、菜单与 `Mod+,`、未配置空态的「去设置」、这两条命令的暴露，以及 `secrets.bin` + `safeStorage`。

- 密钥明文只在 main。响应、错误、日志和 SQLite 不带 secret、secretRef 或路径。
- 不接解析或翻译主链，不做测试连接，不改 PR #238，不把 AC-11 整项标成通过。
- 以后的设置分组、外发同意和诊断导出仍各自开 PR。本页不授权再把无关切片并进来。

## 后果

- 这一次 G18 因本页放行 `settings` 与 `reader`。desktop、contracts 与文档不计入切片数。
- 没有本页的后续 PR 仍然一个切片。
- 保存成功后 `parsing.getParseCapabilities` 可以返回 `configured`。这不表示 AC-11 整项已通过。
