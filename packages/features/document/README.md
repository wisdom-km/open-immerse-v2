# document

统一文档模型里本批交付的部分：由 `WholePageRecognition` 生成稳定 `blockId`，用 PDF 文字层做 `bbox-align`（AC-95），并把采用版块按 `documentId` 写入 `doc_*` 表。

公开 API：`src/index.ts` 导出 `assignStableBlockIds`、`bboxAlign`、`bboxAlignDetailed`、`createAdoptPage`、`createGetAdoptedPage`、`createListAdoptedPages` 与采用版块类型。`src/pure.ts` 只转出无 IO 的块号与对齐函数。`src/adapters/index.ts` 导出 `createSqliteDocumentRepository`、`applyDocumentMigrations`、`documentMigrationSql` 与 `documentMigrationsDirectory`，供装配根经 `@oi/feature-document/adapters` 导入。

所有者：@wisdom-km。热点文件：无。
