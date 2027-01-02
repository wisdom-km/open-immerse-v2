# 发版清单

状态：现行。日期：2027-01-02（Asia/Shanghai）。

本页给人执行。对应 [Issue #40](https://github.com/wisdom-km/open-immerse-v2/issues/40) 的发版清单部分，以及 `docs/reviews/v2-engineering-maturity.md` 的 E-P2-3。打包工具、产物目录、Fuses 与 6 条设计原则红线见 [ADR 0016](adr/0016-m8-packaging.md)。签名、公证、打 tag、创建 Release、对外发版由人执行（PRD §3.2、§8 M8、RULES N-04）。流水线和代码不做自动上传，不做灰度。

Issue #40 里「停用某个 `evaluatorVersion`」的配置位不在本页。

应用版本用 semver。不要把规格文首的 v0.6 当成安装包版本（README「三种版本号」）。应用变更记录从第一次给人安装的构建开始写，不写进 `docs/spec-changelog.md`。

## 发版前

按顺序做。缺一项就停，不对外发版。

1. **构建号。** 记下应用 semver、构建号、git SHA、构建日期（Asia/Shanghai）。Windows 与 macOS 用同一组编号。
2. **changelog。** 写这一次给人安装的构建改了什么。只写用户能看到的变化与已知限制。不把规格变更记录抄过来。
3. **SQLite 迁移备份演练。** 用上一构建留下的样例库走一遍升级：迁移前应有 `staging/` 备份；注入失败时原库保持可打开；`app_schema` 高于本构建支持版本时只读打开，写入次数为 0（ARCHITECTURE §8.4、ADR 0004、AC-66 ①）。演练记录留下命令、构建号与结果。没跑就写「未演练」，不得标成已通过。
4. **安装包。** 从 `release/` 取 Windows NSIS 安装程序与 macOS `.dmg`。确认 `productName` 为 `Open Immerse`。内部测试包若仍是 Electron 默认图标，在验收记录里写明；正式发版前须已有 `.ico` 与 `.icns`。
5. **Fuses。** 对两平台安装后的应用分别跑 `npx @electron/fuses read --app <应用路径>`，与 ARCHITECTURE §9、ADR 0016 的 7 项对照。`EnableEmbeddedAsarIntegrityValidation` 的平台支持以这次实测为准，不预先写成已核实。
6. **真机安装。** 在脱离源码目录的机器上安装。Windows 用 `DESKTOP-0GI64S8`，macOS 用对应真机。截图归档。打开后页面须为 `oi-app://app/index.html`，文献库能开，已有用户数据仍在。
7. **Windows 签名负责人确认。** 由指定的人确认：证书未进仓库；签名由人在本机构建产物上执行；签完再核一次 fuses 读数与安装。负责人姓名或角色、日期写在本次发版记录。未确认则不发 Windows 包。
8. **macOS 公证负责人确认。** 由指定的人确认：公证凭据未进仓库；公证由人执行；公证后应用能在未关 Gatekeeper 的机器上打开。负责人姓名或角色、日期写在本次发版记录。未确认则不发 macOS 包。
9. **回滚准备。** 保留上一构建的安装包与构建号。写明：若需回滚，安装上一构建；若用户库已被新构建写成更高 `app_schema`，旧应用以只读打开新库，写入次数为 0，并提示升级（ARCHITECTURE §8.4）。回滚步骤由人执行，不靠自动降级通道。

## 明确不做

- 不在 CI、打包脚本或应用内做自动上传、自动发 Release、自动更新推送。
- 不做灰度、分批推送或远程开关发版。若以后要做，那是新的产品决定。
- 不把签名证书、公证密钥、API Key 写入仓库、清单、日志或命令历史（N-05）。
- 不把未签名、未公证的内部测试包称为正式发版。

## 发版记录最少要有的字段

| 字段 | 写什么 |
| --- | --- |
| 应用版本与构建号 | semver 与本次构建号 |
| git SHA | 打出该安装包的提交 |
| changelog | 本页第 2 步的条目 |
| 迁移备份演练 | 通过 / 失败 / 未演练，附记录位置 |
| Fuses 读数 | 两平台 `read` 输出的存放位置 |
| 真机截图 | Windows `DESKTOP-0GI64S8` 与 macOS 的归档位置 |
| Windows 签名 | 负责人确认与日期；未做则写未做 |
| macOS 公证 | 负责人确认与日期；未做则写未做 |
| 回滚包 | 上一构建号与安装包位置 |
| 自动上传 / 灰度 | 写「未做」。本仓不做这两项 |
