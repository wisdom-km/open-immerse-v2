# 0016 M8 Windows / macOS 安装包构建流水线与 Electron Fuses

状态：提议。日期：2027-01-02（Asia/Shanghai）。决定人：待 Wisdom 在本页从「提议」改为「采纳」时再写。

本页只记录 M8 打包准备的决定。不改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`（RULES N-10）。不改代码、`package.json` 或锁文件。签名、公证、发版仍由人执行（PRD §3.2、§8 M8、RULES N-04）。来源：[Issue #132](https://github.com/wisdom-km/open-immerse-v2/issues/132)、[#68](https://github.com/wisdom-km/open-immerse-v2/issues/68)、[#70](https://github.com/wisdom-km/open-immerse-v2/issues/70)、[#111](https://github.com/wisdom-km/open-immerse-v2/issues/111)、[#40](https://github.com/wisdom-km/open-immerse-v2/issues/40)。人执行的步骤见 [release-checklist.md](../release-checklist.md)。

基于 `main@bb60a04cea825c240f57ac6739debcefb1e9e6eb` 核对：仓库还没有 `electron-builder` / `electron-forge` 配置；全仓没有 `.ico` / `.icns`；`.gitignore` 已有 `release/` 与 `out/`（PR #357）；`apps/desktop/package.json` 的 `name` 是 `desktop`；窗口标题与 `index.html` 已是 `Open Immerse`；未打包时 renderer 根仍解析为 `dist/../../src/renderer`，已打包时由 `apps/desktop/src/main/renderer-root.ts` 的 `resolveRendererRoot` 按 `app.getAppPath()` 解析。

## 背景

PRD §8 的 M8 交付是「Windows / macOS 安装包构建流水线」。退出条件是：构建产物可安装；AC-67 ③（fuses）通过；签名、公证、发版由人执行。第一版范围把 M8 基础打包与 AC-67 ③ 纳入（`docs/prd/08.md` §8.2）。

ARCHITECTURE §9 要求打包时用 `@electron/fuses` 写入 7 项开关，打包后用 `npx @electron/fuses read --app <应用路径>` 核对。应用页面由 `oi-app://` 提供，因此 `GrantFileProtocolExtraPrivileges` 可以关闭。Issue #70：开发时的 `dist/../../src/renderer` 在安装包里不成立；PR #357 已把已打包路径改为 `resolveRendererRoot`。打包流水线仍须把 renderer 放到该解析能读到的 asar 位置。Issue #111：`release/` 与 `out/` 已写入 `.gitignore`，`tools/check-format/ignore.test.ts` 已实测这些目录被 `check:format` 忽略。Issue #40：M8 前要有一页人执行的发版清单。

当前 `apps/desktop/package.json` 的 npm `name` 是 `desktop`。electron-builder 在没有 `productName` 时会回落到这个 `name`（[Configuration · productName](https://www.electron.build/docs/configuration/)，2027-01-02 查阅）。安装器、快捷方式和 macOS 菜单因此可能出现 `desktop`。

## 选项

1. 用 `electron-forge`。Windows 默认 maker 是 Squirrel.Windows（[`@electron-forge/maker-squirrel`](https://www.electronforge.io/config/makers/squirrel.windows)，2027-01-02 查阅），产物是 `{appName} Setup.exe`、`.nupkg` 与 `RELEASES`。macOS 可用 `@electron-forge/maker-dmg` 做 `.dmg`。Forge 能配 fuses。本仓 Windows 目标是标准 NSIS 安装程序，与 Squirrel.Windows 的默认产物不同。
2. 用 `electron-builder`。Windows 默认目标是 NSIS（[NSIS](https://www.electron.build/docs/nsis/)，2027-01-02 查阅），macOS 用 `.dmg`（[DMG](https://www.electron.build/docs/dmg/)，同日查阅）。`afterPack` 在打包完成、签名之前运行（[hooks](https://www.electron.build/docs/features/hooks/)，同日查阅），可在这里调用 `@electron/fuses`。也可用配置项 `electronFuses`（[Adding Electron Fuses](https://www.electron.build/docs/tutorials/adding-electron-fuses/)，同日查阅）。pnpm workspace 的符号链接用打包暂存目录或 `pnpm deploy` 收成可打包树。
3. 自造安装器，或只发未安装的目录 / zip。安装与卸载要走操作系统标准；M8 退出条件要求构建产物可安装。

## 决定

取第 2 条。下面各条在本页被采纳之前是提议，实现 PR 另开。

### 打包工具

选用 `electron-builder`。本仓打包工具定为它。Windows 目标是标准 NSIS 安装程序，macOS 目标是标准 `.dmg`。`electron-forge` 的 Windows 默认 maker 产出 Squirrel.Windows，本仓不走那条默认路径。

- Windows 目标：`nsis`。开始菜单快捷方式打开；卸载走系统「已安装的应用」。
- macOS 目标：`dmg`。用户把应用拖入「应用程序」，卸载时移出。
- Fuses：在签名之前写入。优先 `afterPack` 调用 `@electron/fuses`；若实现 PR 改用 `electronFuses` 配置，仍须在签名前完成，并以 `npx @electron/fuses read` 的读数为准。
- pnpm：打包输入是暂存目录，或 `pnpm deploy` 得到的目录，避免把 workspace 符号链接原样打进安装包。
- 许可证：`electron-builder`、`@electron/fuses` 在 2027-01-02 的 npm 登记均为 MIT（当日 `pnpm view`：`electron-builder@26.18.0`、`@electron/fuses@2.1.3`）。实现 PR 引入时钉具体版本，并跑 `pnpm run check:license:npm`。传递依赖同样走 G10。本页不把上述版本写成已经引入仓库。

`directories.output` 默认是 `dist`（electron-builder Configuration，2027-01-02 查阅）。本仓不用这个默认值。

### 产物目录

安装包与打包中间产物统一写到仓库根的 `release/`。

实现打包的 PR 必须同时：

1. 保持 `release/` 在 `.gitignore` 中。PR #357 已写入。
2. 保持 `check:format` 忽略该目录。PR #357 已用 `tools/check-format/ignore.test.ts` 实测 `dist/`、`out/`、`release/` 被忽略。若以后再加产物目录，仍须同时进忽略列表。
3. 不把安装包、`.dmg`、`.exe` 提交进仓库（N-12）。

本页不改 `.gitignore`、`.prettierignore` 或格式检查脚本。

### 六条最小设计原则红线

下面 6 条是打包与发版必须守住的最小口径。只写在本页与发版清单，不改 Loom 的设计正文。

1. **应用显示名。** 统一为 `Open Immerse`。打包配置写 `productName: "Open Immerse"`。安装器、开始菜单 / 桌面快捷方式、任务栏、Dock、macOS 菜单栏应用名都用这个名字。不得出现 `desktop`。
2. **保留已有用户数据。** 数据根继续以 `app.getPath("userData")` 为默认（ARCHITECTURE §8.2；当前 `composition-root.ts` 已这样取）。显示名变更后，须保证原目录兼容，或做平滑迁移。安装、覆盖升级与默认卸载都不得丢失文献、译文与笔记。electron-builder 的 `nsis.deleteAppDataOnUninstall` 文档写明只作用于 one-click 安装器（NSIS 文档，2027-01-02 查阅）；无论默认值是什么，本仓默认卸载不得删用户数据。若提供「同时删除数据」勾选项，须写清会删掉文献、译文与笔记，并单独确认；默认焦点在保留数据。Markdown 笔记库不在数据根内，安装与卸载都不碰用户自己的笔记文件夹。
3. **应用图标。** 当前全仓没有 `.ico` / `.icns`。内部测试包若暂用 Electron 默认图标，验收记录必须如实写明。正式发版前补齐 `.ico` 与 `.icns`，安装器、快捷方式、任务栏、Dock 使用同一套图标。
4. **安装与卸载走操作系统标准。** Windows：NSIS 安装程序，开始菜单快捷方式，系统「已安装的应用」卸载。macOS：`.dmg`，拖入「应用程序」，从「应用程序」移出即卸载。不自造安装器。可注册 `.pdf`、`.md` 的「打开方式」，不抢占默认文件关联（DESIGN §4.10 11.5，只读引用）。
5. **打包后静态资源完整、视觉不降级。** 页面继续由 `oi-app://app/index.html` 提供，不退回 `file://`。不放宽 CSP：保持 `style-src 'self'`，零 `'unsafe-inline'`、零 `'unsafe-eval'`。renderer 根已由 PR #357 的 `resolveRendererRoot` 解析：未打包仍用 `dist/../../src/renderer`，已打包优先 `app.getAppPath()/renderer`。打包时须把页面资源打进该解析能读到的位置。须显式打入并在安装后的应用里核对这些生成资源：`katex.min.css`、`fonts/`、`pdf.worker.js`、`openjpeg_nowasm_fallback.js`、`jbig2_nowasm_fallback.js`、preload、CSS、SQLite 迁移文件。核验 `pdfjs-dist` 的 `standard_fonts` 在 asar 下可读（当前 main 侧 `terms-pdf-text.ts` 经 `pdfjs-dist/package.json` 解析该目录）。界面字体继续跟随系统，不额外打包字体文件（DESIGN D2、原则 §3）。
6. **脱离源码目录的真机安装验收。** 在未放置本仓库源码的机器上安装构建产物并打开应用。Windows 在 `DESKTOP-0GI64S8` 截图归档；macOS 在对应真机截图归档。截图进该次验收的证据目录或 CI artifact，不把大图提交进仓库（N-12）。开发机 `pnpm start` 或未安装目录不能代替这一条。

### Electron Fuses（AC-67 ③）

打包时写入下列 7 项，与 ARCHITECTURE §9 一致：

| Fuse | 目标值 |
| --- | --- |
| `RunAsNode` | `false` |
| `EnableNodeOptionsEnvironmentVariable` | `false` |
| `EnableNodeCliInspectArguments` | `false` |
| `EnableCookieEncryption` | `true` |
| `OnlyLoadAppFromAsar` | `true` |
| `EnableEmbeddedAsarIntegrityValidation` | `true` |
| `GrantFileProtocolExtraPrivileges` | `false` |

验收命令：`npx @electron/fuses read --app <应用路径>`。读出的设置须与上表一致，AC-67 ③ 才算通过。

`EnableEmbeddedAsarIntegrityValidation` 在各平台上的实际支持情况，以该命令在对应平台安装包上的实测为准。ARCHITECTURE §9 仍写「各平台是否支持未核实」。官方 Electron 文档描述了 macOS / Windows 上的 asar 完整性校验（[Fuses](https://www.electronjs.org/docs/latest/tutorial/fuses)、[ASAR Integrity](https://www.electronjs.org/docs/latest/tutorial/asar-integrity)，2027-01-02 查阅），本仓尚未对锁定的 Electron 45.2.1 安装包做 `read` 实测。不得预先宣称已核实，也不得把官方文档句子写成已经验收。

Fuses 在签名之前写入。本仓流水线不做签名；人在签名前应确认 fuses 已写入。

### 边界

- 本页与发版清单都不授权自动上传、灰度、自动更新通道，也不把证书、公证密钥或任何密钥写入仓库、流水线或代码（N-04、N-05）。
- 构建流水线只产出可安装文件到 `release/`。Windows 签名、macOS 公证、打 tag、创建 Release、对外发版由人执行。
- Issue #40 里「停用某个 `evaluatorVersion`」的配置位不在本页。
- 本页不改 CSP、协议注册、功能切片或 contracts。

## 后果

- 实现打包时按本页选 `electron-builder`、NSIS 与 `.dmg`，产物进 `release/`，并处理 pnpm 符号链接。Issue #70 的路径解析与 Issue #111 的忽略列表已在 PR #357 落地；打包 PR 仍须把 renderer 放到 asar 内该解析能读到的位置，并保持 `release/` 被忽略。
- 引入 `electron-builder` 与 `@electron/fuses` 的 PR 必须通过 `check:license:npm`，并在 PR 描述写用途、许可证、体积与替代方案（RULES §1.5）。
- 内部测试包可以暂用 Electron 默认图标，但验收记录必须写明。正式发版前要有 `.ico` / `.icns`。
- AC-67 ③ 以打包产物上的 `npx @electron/fuses read` 为准。`EnableEmbeddedAsarIntegrityValidation` 的平台支持在实测前保持未核实。
- 人执行的发版步骤以 [release-checklist.md](../release-checklist.md) 为准。构建成功不等于已经签名、公证或发版。
- 本页不代替 M8 退出条件里的真机安装证据。

## 状态

提议。被取代时改本页状态并指向新页，不在正文里追加「后来改为」。
