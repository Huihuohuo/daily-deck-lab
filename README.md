# Daily Deck V1.1

纯静态个人资讯报刊，复用已验收 V1.1 原型，无自建后端、付费 API 或运行时框架。

**正式网站：https://huihuohuo.github.io/daily-deck-lab/**

生产分支为 main。V1.0 已通过验收；V1.1 新增创意交互栏目，旧三栏目日报保持兼容。

- [V1.1 升级与验收说明](docs/V1.1.md)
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

正式测试日报已清理。正式 data/ 只允许真实资讯或已完成筛选的空日报（is_test:false）；测试样本只保留在隔离测试目录，不进入网站。
栏目顺序：AI 资讯 → 产品发现 → 创意交互 → 商业机会；每栏每日 0—5 条，总量最多 20 条。
原根目录 data.json 与 TESTING.md 是旧链路遗留，不再驱动网站，也不进入 Pages 发布包；旧测试任务不会自动改用新路径。
