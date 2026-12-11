# PR #257 文档检查

树：提交前的工作区，随后成为 `0ef67fa7fd4f2c23bbce6d7b99139fba5a4f8e58`。Node `v22.23.4`（`.nvmrc`）。

## compare-spec-bytes

命令：`node tools/compare-spec-bytes/compare.mjs`

```
compare-spec-bytes: PRD.md 36 parts match f8d5d01dc8af81b73689c7229c983192551fa6fe (198257 bytes)
compare-spec-bytes: ARCHITECTURE.md 66 parts match f8d5d01dc8af81b73689c7229c983192551fa6fe (385159 bytes)
compare-spec-bytes: RULES.md span matches f8d5d01dc8af81b73689c7229c983192551fa6fe (2795 bytes)
compare-spec-bytes: 68 path prefixes
```

退出码 0。

## check-docs

命令：`node tools/check-docs/check.mjs`

```
check-docs: strict
links: 0
anchors: 0
status: 0
verbatim: 0
tree: 0
findings: 0
```

退出码 0。

## check-commits

命令：`node tools/check-commits/check.mjs --base e4c75cae7f1b53b9d72cc944a47c50b7cd59f1d5`

```
check-commits: subjects match Conventional Commits
```

退出码 0。对的是第一笔提交的说明。本证据文件本身是后一笔，不改那句说明的结论。

没有跑产品测试。没有改产品代码。
