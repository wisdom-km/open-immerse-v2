# PR 292 commands

tip: eef3c91cc3362fdb175eae88b10c7fc011ff4a69
node: v22.23.4 (/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node)

## check:deps
```

> open-immerse-v2@ check:deps /agent/repos/open-immerse-v2
> node tools/check-deps/check.mjs


✔ no dependency violations found (618 modules, 1962 dependencies cruised)

exit=0
```

## vitest
```
Testing types with tsc and vue-tsc is an experimental feature.
Breaking changes might not follow SemVer, please pin Vitest's version when using it.

 RUN  v5.0.5 /agent/repos/open-immerse-v2


 Test Files  3 passed (3)
      Tests  17 passed (17)
Type Errors  no errors
   Start at  13:04:20
   Duration  153ms (transform 31%, import 23%, tests 20%, setup 14%, worker 11%)

exit=0
```

命令：`corepack pnpm exec vitest run apps/desktop/test/pdf-extract`

## typecheck
```

> open-immerse-v2@ typecheck /agent/repos/open-immerse-v2
> node tools/typecheck.mjs

exit=0
```

## lint
```

> open-immerse-v2@ lint /agent/repos/open-immerse-v2
> node tools/gate-remediation/run.mjs --id G2 -- eslint . --max-warnings 0

exit=0
```

## check:format
```

> open-immerse-v2@ check:format /agent/repos/open-immerse-v2
> node tools/gate-remediation/run.mjs --id G1 -- node tools/check-format/check.mjs

Checking formatting...
All matched files use Prettier code style!
exit=0
```

## 重跑记录

- 提交 `933cdc869c3dcc3769514c961948661f19d0b83a` 的 CI `node` 与 `worker-health-windows` 失败：`apps/desktop/src/renderer/pdf-extract/vitest.pdf-extract.config.mjs` import 了 `node:path`，触发 `ui-through-seam` 与 `renderer-isolation`。
- 已删除该本地 vitest 配置，并把 3 个单测移到 `apps/desktop/test/pdf-extract/`，由根 `vitest.config.ts` 的 `apps/desktop/test/**/*.test.ts` 收集。
- 测试导入 renderer 的 canvas 类型，根 `tsconfig.json` 无 DOM。已按既有 UI 测试写法：从根 tsconfig 排除该目录，并加入 `tsconfig.ui.json`。首次把测试放进根工程时 `typecheck` 退出码 2（`CanvasRenderingContext2D`）；改登记后在 `eef3c91cc3362fdb175eae88b10c7fc011ff4a69` 上重跑，上表命令全部退出码 0。
- 未跑全量 vitest。
