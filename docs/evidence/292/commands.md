# PR 292 commands

tip: e57c193b9e8294f46965e4f2a7552c0018734892
node: v22.23.4 (/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node)

## vitest
```
Testing types with tsc and vue-tsc is an experimental feature.
Breaking changes might not follow SemVer, please pin Vitest's version when using it.

 RUN  v5.0.5 /agent/repos/open-immerse-v2


 Test Files  3 passed (3)
      Tests  19 passed (19)
Type Errors  no errors
   Start at  13:32:56
   Duration  141ms (transform 31%, import 21%, tests 19%, setup 17%, worker 10%)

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

## check:deps
```

> open-immerse-v2@ check:deps /agent/repos/open-immerse-v2
> node tools/check-deps/check.mjs


✔ no dependency violations found (661 modules, 2079 dependencies cruised)

exit=0
```

## check-arch-graph --strict
```
arch-graph: undocumented 0
arch-graph: planned 11
arch-graph: unmapped 0
arch-graph: index 0
arch-edge-planned	ADP	PV
arch-edge-planned	ADP	PY
arch-edge-planned	ADP	WC
arch-edge-planned	MAIN	PV
arch-edge-planned	PRE	C
arch-edge-planned	PV	C
arch-edge-planned	PV	K
arch-edge-planned	PV	PN
arch-edge-planned	PY	C
arch-edge-planned	UI	UK
arch-edge-planned	WC	C
exit=0
```

## 重跑记录

- 已将 `origin/main` merge 进本分支。
- `dir === "ttb"` 的外接框改为：在 transform 局部坐标里左右 `±width/2`、沿列向下 `height`，再投影并归一化。
- 上表命令在 `e57c193b9e8294f46965e4f2a7552c0018734892` 上重跑，全部退出码 0。未跑全量 vitest。
