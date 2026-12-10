# Daily Deck

纯静态个人资讯报刊。直接复用已验收 V1.1 HTML 原型，不引入运行时框架或 AI API。

当前开发分支：`codex/daily-deck-package-02`。任务包 01 已验收；任务包 02 开发完成，待人工验收；未部署到现有 Pages main。

- [任务包 02 验收与交接](docs/PACKAGE-02.md)
- [任务包 01 交接记录](docs/PACKAGE-01.md)
- [数据格式](docs/DATA-FORMAT.md)
- [原测试链路说明](TESTING.md)

预览：`python3 -m http.server 8765 --bind 127.0.0.1`，随后打开 http://127.0.0.1:8765/ 。
测试：`npm ci && npm run validate && npm test`。npm 依赖只供开发测试，网站运行时无需安装。
