# ingest

`ingest` 切片负责打开文献与导入流水线编排。`openDocument` 只登记打开并返回 `jobId`，不启动识别或翻译。用户切到「对照」或「译文」后，由 `startPipeline` 按当前路线编排：提取页面、必要时整页识别、采用、翻译。`resumeIngest` 从已保存的采用页与译文状态续跑，跳过已完成页。

规则在 `src/domain/`：`ingest-policy.ts` 根据已保存事实算出下一步，不调用网络，不点名积木实现。`src/pure.ts` 只转出这些纯函数与类型。用例经端口协作，不 import 其他切片的实现包。外发检查走 `@oi/contracts` 的 `EgressCheck`。识别与翻译调度必须带 `documentId`。单页失败隔离，不中断整份文档。取消令牌只看 `aborted`。

公开 API：`src/index.ts` 转出打开用例、流水线用例、端口类型和 `createIngestIpcHandlers`。`src/adapters/index.ts` 导出 `applyIngestMigrations`、`ingestMigrationSql`、`ingestMigrationsDirectory` 与 `createSqlitePageCountStore`，供装配根经 `@oi/feature-ingest/adapters` 导入。测试替身在 `src/testing/`。`openDocument.expose` 仍由既有 IPC 接线决定。

所有者：@wisdom-km。热点文件：无。
