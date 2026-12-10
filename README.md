# Daily Deck V1.0

纯静态个人资讯报刊，复用已验收 V1.1 原型，无自建后端、付费 API 或运行时框架。

**正式网站：https://huihuohuo.github.io/daily-deck-lab/**

生产分支为 main。任务包 01、02 已通过人工验收；任务包 03 开发与部署技术验证完成，待正式网站及普通 ChatGPT 真实写入验收。

- [任务包 03 验证与验收记录](docs/PACKAGE-03.md)
- [ChatGPT 写入与真实链路测试指令](docs/CHATGPT-WRITER.md)
- [数据格式](docs/DATA-FORMAT.md)
- [公开数据范围](docs/PUBLIC-DATA.md)
- [任务包 01 记录](docs/PACKAGE-01.md)
- [任务包 02 记录](docs/PACKAGE-02.md)

更新路径：data/index.json 与 data/YYYY-MM-DD.json，二者在同一个 Git 提交中更新。
main 提交自动触发校验和发布；失败保留上一版线上站点。本仓库不创建每日定时触发器。

开发验证：
```sh
npm ci
npm run validate
npm test
npm run build
```
本地预览：python3 -m http.server 8765 --bind 127.0.0.1 ，然后打开 http://127.0.0.1:8765/ 。

当前包含明确标记的测试日报，不能视为真实资讯。首次正式日报若与测试日报同日，需按写入说明明确替换，不自动混合。
原根目录 data.json 与 TESTING.md 是旧链路遗留，不再驱动网站，也不进入 Pages 发布包；旧测试任务不会自动改用新路径。
