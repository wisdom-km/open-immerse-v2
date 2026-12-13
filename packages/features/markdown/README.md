# markdown

单文件 `.md` 的 core 与 adapters：打开、读取、最近、关闭、只读能力。解析在 `domain/parse/`。没有界面。

公开 API：`index.ts` 转出解析 seam，以及 `createOpenFile`、`createReadFile`、`createListRecent`、`createClose`、`createGetCapabilities`、`createOpenSessions`。读文件、`fs.watch` 监视、`md_recent` 与根内图片登记在 `src/adapters/`，不从 `index.ts` 导出。宿主装配不在这里。

所有者：@wisdom-km。热点文件：无。
