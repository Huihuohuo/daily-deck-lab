# ChatGPT 写入与真实验收指引

网站：https://huihuohuo.github.io/daily-deck-lab/
仓库：Huihuohuo/daily-deck-lab
生产分支：main
每日计划：北京时间 12:00。触发任务由用户在网站验收后交由 ChatGPT 建立；本仓库不创建定时触发器。

## 写入前

1. 使用目标 ChatGPT 环境中实际可用的 GitHub 应用工具；先核实是否支持文件写入、Git 树/提交、分支和合并。不具备这些能力时如实报告，不声称更新成功。
2. 读取 main 的最新提交、data/index.json、当天 data/YYYY-MM-DD.json（若存在）、config/sources.json，以及本说明和 DATA-FORMAT.md。
3. 信息源配置是候选清单，目前 enabled 为 false；这不代表已完成每日搜集。GPT 正式启用和维护信息源前应核查其可访问性与可信度。
4. 汇总真实资讯，三个栏目各 0—5 条，不凑数，不虚构证据、热度、价格、收入和使用限制。无法核实的可选字段省略或置空。
5. 使用稳定的全局唯一 ID。不同日期不可复用相同 ID；同日修订同一条内容必须保留 ID。

## 数据格式

以 docs/DATA-FORMAT.md、assets/data.mjs 的校验和现有日期文件为准。

最小日报：
```json
{
  "schema_version": 1,
  "date": "2026-12-10",
  "updated_at": "2026-12-10T12:10:00+08:00",
  "is_test": false,
  "letter": "火火，今天的资讯整理好了。",
  "sections": {"ai": [], "product": [], "business": []}
}
```

索引条目必须包含相同的 date、updated_at、is_test。全空日报也必须写入日期文件和索引，表示“已完成筛选，暂无推荐”；没有当天条目表示尚未发布。
collected_at 是资讯收录时间，不是文章发布时间；updated_at 必须记录实际完成时间，不能固定伪装为 12:00。历史日期后补发布可以具有更晚的实际 updated_at。

## 同日合并

脚本 scripts/update-core.mjs 是可执行参考实现：

- 以 ID 为主识别同一条内容；原文 URL 去掉片段与 utm_、fbclid、gclid 后相同也视为同一条。无原文 URL 时，用同栏目规范化标题判重。
- 合并时保留原 ID，更新传入字段，保留未传入的已有字段。需要清空某个可选字段时明确传 null。
- 空栏目数组不删除已发布内容。不得为了满足最多 5 条而截断或挤掉旧内容；合并后超过 5 条时停止写入并报告，需要明确取舍。
- ID 与链接指向不同旧内容、跨日期 ID 冲突、时间倒退或字段错误时停止写入。
- 内容变化必须递增 updated_at；重复相同输入应成为无变化操作，不重复追加。
- 不修改其他日期，不删除历史日报或索引条目。
- 首次正式发布若当天已有 is_test:true 测试日报，必须明确选择“将当日测试日报替换为正式日报”；不能自动混合测试和正式内容。脚本对应 --replace-test，仅允许 true → false。其他历史测试日报保留并继续显示测试标记。

## 提交方式

优先：基于最新 main 提交构造 Git 树，一次原子提交日报与索引；移动 main 引用时使用 expected_sha 检查，不强推。如果 main 已变化，重新读取和合并，不能覆盖另一写入者的提交。

若只能逐文件写入：创建临时分支，分别写入日报和索引，创建 PR，待校验通过后合入 main。不要在 main 上分两次提交这两个文件。

本地可用：
```sh
npm ci
node scripts/upsert-issue.mjs incoming.json
node scripts/upsert-issue.mjs incoming.json --write
npm run validate
npm test
npm run build
```
首次替换当日测试日报时加 --replace-test。脚本默认只校验，--write 才会修改文件。最终日报与索引必须处于同一 Git 提交。
不要提交 incoming.json、临时文件、API 密钥、令牌、邮箱、私信、私人笔记或其他敏感信息。数据均为公开资讯。

## 发布与验收

合入 main 自动触发 Validate and publish Daily Deck。校验或测试失败时不会部署，线上保留上一版成功发布。失败的提交仍可能留在公开 GitHub 仓库中；不能把发布校验当成隐私过滤器。

写入者应记录提交 SHA，等对应 Actions 成功后读取公开 data/index.json 和目标日期文件核对内容。网站重新打开或刷新后读取最新索引；本版不在后台持续轮询，也不声称已验证长期定时任务稳定性。

## 可直接交给普通 ChatGPT 的真实链路测试指令

请使用你当前实际可用的 GitHub 已连接应用，对 Huihuohuo/daily-deck-lab 的 main 分支完成一次真实写入测试：
先读取 docs/CHATGPT-WRITER.md、docs/DATA-FORMAT.md 和当前数据。
本次只写明确标记的测试内容，不搜集或虚构真实资讯。
使用北京时间今天的日期，is_test 保持 true；如果当天已经存在正式日报，则停止，不覆盖正式内容。
只在商业机会栏目新增一条全局唯一测试 ID（标题“【ChatGPT 写入验收】自动发布链路验证”），摘要注明本条仅用于验证自动写入，不构成商业推荐；其他必填字段按格式提供。
同日合并并保留原条目，若超过 5 条则停止报告；同步更新实际 updated_at 及索引。
在同一个 Git 提交中提交日报和索引，不修改代码或工作流，不手动部署，不创建定时任务。
记录提交 SHA；等待该提交的 Actions 成功，读取公开数据确认新 ID 出现，并说明你使用的实际工具及未能验证的部分。若没有写入能力，请明确报告限制。

完成后由用户打开网站，核对新增内容、日期、实际更新时间和历史日报。
