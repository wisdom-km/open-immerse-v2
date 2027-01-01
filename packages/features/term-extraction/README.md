# term-extraction

`term-extraction` 切片：本文术语抽取、8 态状态机、两层术语表（论文级 / 文献库级）与术语候选规范化。规则在 `src/domain/`。用例在 `src/application/`。SQLite 表前缀 `tx_`。LLM 调用经 `@oi/providers` 的 `ChatTransport`，服务商细节不进本切片。外发检查与预算闸门经端口注入，本切片不 import `settings` 或 `budget`。

公开 API：`src/index.ts` 导出纯函数、用例工厂与端口类型。`src/pure.ts` 只转出无 IO 的 domain 函数与类型。`src/adapters/index.ts` 导出 SQLite 存储、LLM 适配器与迁移。`src/ui/index.ts` 导出术语侧栏，经 `./ui` 入口给阅读器装配。测试替身在 `src/testing/`。

付费抽取在发请求前调用 `BudgetGate.reserve`，科目为「服务商 + term-extraction」，并透传 `documentId`。未配置、未同意、外发拒绝或预算不足时请求数为 0。取消时释放预占，已抽到的术语保留。重试跳过已完成页。

所有者：@wisdom-km。热点文件：无。
