# 执行计划

超过 300 行，并且同时落到 `settings` 与 `reader` 两个切片，所以先写这份计划。分支 `feature/m2-settings-keys-249`。基线 `main@509860cf658135ee1ece986fde3e6f31149c7eb9`。

本任务受 UI 与业务核心解耦约束：ARCHITECTURE.md §2.1 与 RULES.md §8。改 UI 不得改变核心行为，也不得让核心测试失败；seam 不够用时先停下来说明缺什么。

任务类型同时包含 seam 暴露、core 密钥端口和 UI。Wisdom 2026-12-04 要求这三块同一次交付，不先拆成合入后再做的契约 PR。见 [docs/approvals.md](../approvals.md) 2026-12-04 20:28 两行，以及 [docs/adr/0013-m2-settings-and-reader-link.md](../adr/0013-m2-settings-and-reader-link.md)。

## 现状理解

- 已有行为：`settings.saveParseService` 与 `settings.getParseServiceStatus` 的形状已在 [packages/contracts/src/ipc/settings-parse.ts](../../packages/contracts/src/ipc/settings-parse.ts)，`expose` 为 false。`parsing.getParseCapabilities` 已暴露。生产状态用 [packages/features/settings/src/adapters/unavailable-secret-lookup.ts](../../packages/features/settings/src/adapters/unavailable-secret-lookup.ts)，有元数据行时返回 `secret_unavailable`，不读 `secrets.bin`，不返回 `configured`。`set_providers` 只有读。文件菜单只有「打开…」和「返回文献库」。对照/译文空态有 E2 句「本阶段暂不提供译文，请先阅读原文。」和未配置时的「解析服务尚未配置。」，没有「去设置」。
- 相关的节：[DESIGN.md](../../DESIGN.md) §2、§4.2、§4.5.4；[docs/design-principles.md](../design-principles.md) §1 P3–P5、P7 与 §3；[docs/arch/02-05.md](../arch/02-05.md) settings 行与 AC-11 段；[docs/arch/08-03.md](../arch/08-03.md)；[docs/prd/08.md](../prd/08.md) M2 段。AC-11 整项仍不标通过。
- 还没做的部分：应用内设置页、菜单与 `Mod+,`、空态文字链、两条 settings 命令的暴露与 handler、可写元数据、`secrets.bin` + `safeStorage`。

## 计划 / 实际

| 步骤 | 计划 | 实际 | 证据 |
| --- | --- | --- | --- |
| 1 | 两条 settings 命令 `expose` 改为 true，跑 codegen。响应和错误仍不带 secret、secretRef 或路径 | `settings-parse.ts` 两条 `expose: true`。`pnpm codegen` 写出三份生成物。保存请求才有 `secret`。`IpcJsonSchema` 补上 `minItems`，因为允许主机数组有 `minItems: 1` | 实现提交；命令退出码见证据目录 |
| 2 | `ParseServiceStore` 增加写入。保存用例先写密钥，失败则不写元数据；元数据失败则回滚刚写的密钥。成功体只有 `{ state: "configured" }` | `writeMetadata` 在事务里先删后插。`createSaveParseService` 先 `put` 槽位 `parse`，写入失败则 `revert`。成功体只有 `{ state: "configured" }` | 同上 |
| 3 | `createFileSecretStore` 写 `secrets.bin`。密文来自注入的 cipher。Electron `safeStorage` 只在 desktop main。不可用时不落明文，返回 `secret_unavailable` | 文件是 `{ v: 1, slots }`，模式 `0o600`，临时文件改名。适配器不 import `@oi/kernel`。`electronSecretCipher` 包住同步 `safeStorage`。读不到 `safeStorage` 时当作不可用，不写明文 | 同上 |
| 4 | 生产装配换成这个端口。`parsing.getParseCapabilities` 与 `settings.getParseServiceStatus` 共用同一个状态用例 | `settings-wiring.ts` 用 `createFileSecretStore` 和 `storage.layout.secretsFile`。没有存储时三条都返回 `handler_threw`。不再走 `createUnavailableSecretLookup` | 同上 |
| 5 | 应用内设置页：返回与 Esc；左导航只有「AI 服务」；表单顺序为服务商、接口格式、基础地址、模型、允许的主机、密钥、状态、唯一主按钮「保存」。不回填密钥，不回读元数据 | `SettingsScreen` 盖在当前屏上。导航只有「AI 服务」。空项不发送。保存失败行内提示并保留已填内容。成功只清空密钥输入并显示「已设置」 | 同上 |
| 6 | Windows 文件菜单与 mac 应用菜单「设置…」，加速键 `CmdOrCtrl+,`。阅读屏保持挂载，返回后视图和滚动位置还在 | 文件菜单（Windows / Linux）与 mac 应用菜单都有「设置…」。darwin 的文件菜单没有这项。事件 `oi-open-settings`。文献库和阅读屏用 `hidden` 与 `inert` 留在树上 | 同上 |
| 7 | 空态在降级句之后加文字链「去设置」，只在该句出现时渲染。E2 句保留。`configured` 与 W7 错误不显示这句和链接 | 链接是 `<a href="#oi-open-settings" data-open-settings>`。只在降级句非空且调用方传入 `onOpenSettings` 时出现。E2 句仍在 | 同上 |
| 8 | 规格里因此失真的现状句补上 2026-12-04。不把 AC-11 整项改成通过。不改 DESIGN 正文 | `docs/arch/02-05.md`、`docs/prd/08.md` 用 2026-12-04 补正。变更记录一行。DESIGN、设计原则和 `docs/design/**` 未改。AC-11 未标通过 | 同上 |

## 决策记录（Decision Log）

| 决定 | 理由 | 日期（Asia/Shanghai） | 谁定的 |
| --- | --- | --- | --- |
| 下一笔先做设置与密钥最小可用路径。不进 M3，不合入 PR #238，不发版，不把真实 Key 写入仓库或 CI，不把 AC-11 整项标通过 | 「按推荐：批准下一笔先做设置与密钥最小可用路径；等 Loom 入口与页面原则检查后再拆任务；不进 M3；不合入 PR238；不发版；不把真实 Key 写入仓库或 CI；不把 AC-11 整项标通过」 | 2026-12-04 20:28 登记。范围卡作答回合曾被切断，这个时间不是另造的亲见时钟 | Wisdom |
| 6-1 A：未配置空态加文字链「去设置」，落到设置 › AI 服务 | 「按推荐：加文字链「去设置」」 | 2026-12-04 20:28 | Wisdom |
| 6-2 A：左导航本笔只露出「AI 服务」 | 「按推荐：只露出「AI 服务」」 | 2026-12-04 20:28 | Wisdom |
| 6-3 A：唯一主按钮「保存」，测试连接后置 | 「按推荐：用「保存」提交，测试连接后置」 | 2026-12-04 20:28 | Wisdom |
| 最小编辑是整单重填后再保存，不回填密钥，也不先做不含 secret 的元数据回读 | `getParseServiceStatus` 成功体只有 `{ state }`，保存每次都要 `secret`。回填其他字段要新的 seam | 2026-12-04 | 交接约束，来自已有契约，不是新的业主决定 |
| 两条命令与 UI、密钥端口同一次交付，并记 ADR 0013 | 只改 `expose` 会让渲染进程能调、主进程没人接。G18 会计 `settings` 与 `reader` 两个切片 | 2026-12-04 | 交接要求同一次交付；ADR 记录这个已批例外 |

## 证据链接

- [docs/evidence/250/commands.md](../evidence/250/commands.md)：实现提交 `4f6ddea` 上的命令和退出码。本文件的 PR 号替换在其后的证据提交，没有重跑那些命令。

## 自检

- [x] 影响 arch / prd 吗？影响。同一次实现更新 [docs/arch/02-05.md](../arch/02-05.md) 与 [docs/prd/08.md](../prd/08.md) 里「expose 仍为 false / 生产不返回 configured」的现状，并在规格变更记录加一行。不改 AC-11 的通过状态。
