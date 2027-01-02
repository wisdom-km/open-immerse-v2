# 命令日志

PR #362。实现提交 `33f71b5a7333c6a13b01b375ab9d9ea260fa4b87`。日期 2027-01-02。未改日志。没有改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`。没有改 `.cursor/environment.json`、`.cursor/install.sh`。

执行前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。工作目录是仓库根，除非另注。测完已删除 `release/` 与 `apps/desktop/out/`。Windows NSIS 与 macOS DMG 未在本 Linux VM 上跑，标「待真机/对应平台核实」。

## pnpm run check

argv：`corepack pnpm run check`

在实现提交 `33f71b5` 的干净工作树上跑。退出码 0。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 765 non-generated lines`。`check-license: npm licenses accepted`。`check-commits: subjects match Conventional Commits`。G7 `git diff --exit-code` 通过。

首次在未提交工作区跑时，G7 因工作区有 diff 失败；提交后重跑通过。另一次在未清理 `apps/desktop/out/` 时 lint 扫到 stage 生成文件失败；清理后重跑通过。

## arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。`undocumented 0`，`unmapped 0`。

## desktop build

argv：`corepack pnpm --filter desktop run build`

退出码 0。

## 定向 vitest

argv：`corepack pnpm exec vitest run apps/desktop/test/packaging-fuses.test.ts apps/desktop/test/packaging-stage.test.ts apps/desktop/test/emit-reading-features.test.ts`

退出码 0。Test Files 3 passed（3）。Tests 15 passed（15）。Type Errors no errors。

## package:dir

argv：`corepack pnpm --filter desktop run package:dir`

退出码 0。electron-builder 26.18.0，Electron 45.2.1，产物 `release/linux-unpacked/open-immerse`。`package:stage` 的 ESM 检查通过。

`app.asar/package.json`：

```
name= open-immerse
productName= Open Immerse
```

asar 内导入：

```
import { createChatTransport, } from "@oi/providers";
import { renderMarkdown } from "@oi/feature-markdown";
```

解包后加载 `llm-chat-provider.js` 与 `snapshot.js` 成功。asar 内无残留 `providers/dist/index.js` 或 `markdown/dist/index.js`。

首次 `package:dir` 因 stage `name: "Open Immerse"` 被 electron-builder 判 `Invalid name` 失败；改为合法 npm `name: "open-immerse"` 并保留 `productName: "Open Immerse"` 后重跑通过。

## verify:fuses

argv：`corepack pnpm --filter desktop run verify:fuses`

退出码 0。默认选中 `release/linux-unpacked/open-immerse`。

```
Fuses for /agent/repos/open-immerse-v2/release/linux-unpacked/open-immerse
  RunAsNode: expected false, read false [ok]
  EnableNodeOptionsEnvironmentVariable: expected false, read false [ok]
  EnableNodeCliInspectArguments: expected false, read false [ok]
  EnableCookieEncryption: expected true, read true [ok]
  OnlyLoadAppFromAsar: expected true, read true [ok]
  EnableEmbeddedAsarIntegrityValidation: expected true, read true [ok]
  GrantFileProtocolExtraPrivileges: expected false, read false [ok]
ARCHITECTURE §9 fuses match
```

## 未跑

- `pnpm --filter desktop run package:win`：待真机/对应平台核实
- `pnpm --filter desktop run package:mac`：待真机/对应平台核实
- Windows 真机 DESKTOP-0GI64S8 安装启动与 `userData` 路径：待真机核实
- 打包后 GUI 启动：本 VM 未做
