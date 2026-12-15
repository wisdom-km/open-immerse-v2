# markdown

单文件 `.md` 的 core 与 adapters：打开、读取、最近、关闭、只读能力。解析在 `domain/parse/`。没有界面。

公开 API：`index.ts` 转出解析 seam，以及 `createOpenFile`、`createReadFile`、`createListRecent`、`createClose`、`createGetCapabilities`、`createOpenSessions`。读文件、`fs.watch` 监视、`md_recent` 与根内图片登记仍不从 `index.ts` 导出。宿主通过 `@oi/feature-markdown/main` 取得这四个工厂和 `markdownMigrationsDirectory()`。宿主装配不在这个切片里做。

所有者：@wisdom-km。热点文件：无。
