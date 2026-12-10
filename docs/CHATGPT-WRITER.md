# Daily Deck V1.1：ChatGPT 每日写入规范

仓库：https://github.com/Huihuohuo/daily-deck-lab
网站：https://huihuohuo.github.io/daily-deck-lab/
生产分支：main
计划更新时间：北京时间每日 12:00。本次升级不创建或修改定时任务；由 ChatGPT 在升级完成后同步其现有每日来信任务。

## 内容与栏目

按以下顺序编写 sections：
- ai：AI 资讯
- product：产品发现
- creative：创意交互
- business：商业机会

各栏目每天 0—5 条，每日日报最多 20 条，不凑数。完整阅读为默认，无展开门槛。
创意交互收录 Creative Coding、Vibe Coding 的视觉效果、动效、交互机制和实验性设计，如镭射闪卡、撕卡包、拟物交互、趣味物理或手势交互。无需是完整产品，无需高热度；不要把同一作品无理由重复塞进产品发现与创意交互。

先读取当前版本的 DATA-FORMAT.md、data/index.json、当天文件（若存在）、config/sources.json 和 main 最新提交，不能根据聊天记忆猜测格式。
核查原作者、演示、源码、引用条件和信息日期。不能确认的可选字段省略，不能虚构热度、实现方式、证据或收益。
信息源配置仅为候选清单，不代表已抓取或已核实；ChatGPT 负责持续维护具体韩国及全球创意开发者来源。CodePen、Codrops 和 Awwwards 可作为发现入口。

## 最小正式日报

schema_version 仍为 1；旧三栏目文件可以读取，但新写入提供四个数组。
下例只展示格式；实际日期、时间、来信内容必须使用真实值，不把示例作为资讯发布。

```json
{
  "schema_version": 1,
  "date": "2026-12-10",
  "updated_at": "2026-12-10T12:10:00+08:00",
  "is_test": false,
  "letter": "火火，今天的资讯整理好了。",
  "sections": {
    "ai": [],
    "product": [],
    "creative": [],
    "business": []
  }
}
```

公共必填字段：id、title、summary、collected_at。其他公共字段参见 DATA-FORMAT.md。
creative 的可选扩展字段为：
author:{name,url}、interaction_mechanism、creative_highlights、implementation、
replication_difficulty、application_ideas、demo_url、source_code_url。
链接必须为 HTTPS，正文为纯文本，不上传任意 HTML 或 SVG 字符串。

全空日报仍应写入当天文件和索引，表示今日已完成筛选但暂无推荐。
索引条目必须包含与日报完全相同的 date、updated_at、is_test。updated_at 是实际完成/修订时间，不是固定计划时间；collected_at 不是原文发布时间。

## 同日去重与合并

scripts/update-core.mjs 为可执行参考：
1. ID 在全局唯一，同一天修订保留 ID，不跨日期复用。
2. 同栏目按 ID 优先定位；原文 URL 规范化后相同也视为同一条。
3. creative 若无 original_url，使用 demo_url；再无演示链接时使用 source_code_url 进行 URL 判重。最后才回退到规范化标题。
4. URL 规范化会移除片段以及 utm_、fbclid、gclid 参数，保留其他参数。
5. 合并时保留原 ID，更新传入字段，保留未传入的已有字段。可选字段需清空时明确传 null。
6. 缺失 creative 的旧日报按 [] 参与合并；空数组不删除已有内容。不得为了满足上限而静默截断或挤掉旧内容。
7. 合并后单栏目超过 5 条、ID 与链接匹配不同旧内容、跨日期 ID 冲突、时间倒退或格式错误时停止并报告。
8. 内容变化必须递增 updated_at。相同输入重复执行不应产生重复条目或无意义改写。
9. 不修改、删除其他历史日报和索引条目。旧三栏目记录无需仅为补空数组而回写。

## 原子提交与自动发布

优先基于最新 main 构造 Git 树，一次提交日期文件和 data/index.json。
移动 main 引用时使用 expected_sha；发现分支已变，重新读取合并，不强推。
若当前应用只支持逐文件写入，在临时分支完成两份文件，通过 PR 校验后合入 main；不能在 main 上分两次提交日报和索引。

本地参考命令：
```sh
npm ci
node scripts/upsert-issue.mjs incoming.json
node scripts/upsert-issue.mjs incoming.json --write
npm run validate
npm test
npm run build
```
第一条更新命令只校验；--write 才会写本地文件。最终仍须同一次 Git 提交发布，不提交 incoming.json 或临时文件。

合入 main 后等待对应 Validate and publish Daily Deck 的校验及部署成功，记录提交 SHA。
随后读取公开索引和目标日期文件，确认字段、ID 和实际更新时间。网站打开或刷新后读取新索引，不在后台持续轮询。
若目标 ChatGPT 环境没有必要的写入、提交或合并工具，应明确报告限制，不能声称已发布。

## 正式数据与测试边界

正式数据必须 is_test:false；当前正式测试日报已清理，不得重新引入。
CI 禁止正式 data/ 中包含 is_test:true；失败提交也可能公开，不能把 CI 当作隐私过滤器。
测试仅在 tests/fixtures 或隔离环境进行，不能向 main 添加“测试一下”的日报或测试资讯。
现有 --replace-test 只为离线历史迁移兼容保留，不是向正式环境写测试日报的许可。
禁止写入密钥、令牌、邮箱、私信、私人笔记及其他敏感资料；详见 PUBLIC-DATA.md。

## 升级后的任务同步

ChatGPT 在维护现有每日来信任务时应同步四栏目顺序、每栏 0—5 条/总量 20 条、creative 字段与筛选标准，以及原子写入与正式数据规则。
本次 Codex 不创建新任务，也不修改任何已有定时任务。
