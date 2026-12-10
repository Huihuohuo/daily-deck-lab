# Daily Deck V1 数据结构

本目录中的日报全部是排版和逻辑测试数据，不能视为已核实资讯。运行时不依赖 npm 包。

## 文件与读取顺序

- `data/index.json`：`schema_version: 1`、`timezone: "Asia/Shanghai"`、`issues` 数组。
- 每个索引条目：`date`（YYYY-MM-DD）、`updated_at`（带时区 ISO 8601 时间）、`is_test`（布尔值）。
- `data/YYYY-MM-DD.json`：`schema_version: 1`、`date`、`updated_at`、`is_test`、可选 `letter`、`sections`。
- `sections` 必须包含 `ai`、`product`、`business` 三个数组，各 0—5 条。
- 索引与日报的 date、updated_at、is_test 必须一致。日期不依赖数组顺序，网站按日期降序显示。
- 页面只将北京时间不晚于今天的有效日报作为默认或跨日期内容；未来索引记录不会提前出现在默认日报中。
- 日期不存在于索引表示未发布；已发布的空数组表示该栏目暂无推荐。全空日报仍是一份已发布日报。
- 全部发布时间和收录时间显示为北京时间，实际更新依据日报 updated_at，不假定恰好 12:00。

页面先请求索引，再读取最新可用日报。日期切换按需读取；栏目与收藏沿用原型的跨日期浏览方式，最多 4 个并发请求，已加载内容在当前页面会话内复用。大规模历史归档的分页或查询索引不属于本轮。

## 资讯字段

必填：`id`、`title`、`summary`、`collected_at`。
ID 使用 1—128 位英文字母、数字、下划线、冒号或连字符；全局唯一，并在内容修订和排序变化时保持不变。

公共可选字段：

- `tags`：非空字符串数组。
- `sources`：包含 name 和可选 url 的对象数组。
- `original_url`：原文 HTTPS 链接。
- `published_at`：带时区 ISO 8601 时间。
- `image`：src、alt 和可选 caption；src 支持 assets/ 下站内 SVG/PNG/JPEG/WebP/AVIF 或 HTTPS URL。生产图片需确认引用权和稳定性。
- `layout`：standard（默认）或 wide；允许图文混排，不设统一卡片高度。

AI：`update`（更新内容）、`impact`（实际影响）、`conditions`（使用条件或限制）。

产品：`core_features`、`recommendation`、`experience_url`、`heat: {label, evidence}`、`replication_difficulty`、`ideas`。

商业：`demand`、`evidence`、`entry_point`、`difficulty`、`monetization`。

扩展文本字段可以省略、为 null 或为空字符串；空值不生成对应标签。不能确认的数值和证据不编造。正文全部作为纯文本渲染，支持换行，不解析 HTML。站内插画从已验收原型提取，JSON 不保存 SVG 或脚本。

## 信息源配置

`config/sources.json` 包含 schema_version 和 sources。条目包含 id、name、url、categories、enabled 和可选 notes。本轮候选源均 disabled，不开展抓取或自动维护。

## 写入与发布

同日合并与原子提交规范见 CHATGPT-WRITER.md；可执行参考见 scripts/update-core.mjs。Pages 只发布通过校验的静态构建，不把格式校验当成 GitHub 权限控制或新闻真实性判断。正式写入前需核查目标 ChatGPT 的实际工具权限。
