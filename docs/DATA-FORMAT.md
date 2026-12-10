# Daily Deck V1.1 数据格式

## 路径与兼容性

生产分支为 main：
- data/index.json：schema_version:1、timezone:"Asia/Shanghai"、issues 数组。
- 每个索引条目：date（YYYY-MM-DD）、updated_at（带时区 ISO 8601）、is_test（正式资料必须 false）。
- data/YYYY-MM-DD.json：schema_version:1、date、updated_at、is_test、可选 letter 和 sections。
- config/sources.json：可维护信息源候选配置。

V1.1 保留 schema_version:1。栏目显示、搜索及跨日期浏览顺序固定为：
1. ai：AI 资讯
2. product：产品发现
3. creative：创意交互
4. business：商业机会

新写入应提供四个数组，每栏目 0—5 条，每日日报最多 20 条。旧 V1.0 日报允许缺少 creative，读取和合并时按空数组处理，不修改原对象，也不为补空栏目强制重写历史文件。creative:null 或其他非数组值不是合法空栏目。旧 ai、product、business 仍为必需数组。

索引与日报的 date、updated_at、is_test 必须一致。索引没有当天条目表示尚未发布；已发布日报的空栏目表示暂无推荐。允许四个栏目全空，但仍需写入当天文件和索引，表示已完成筛选。
所有展示时间按北京时间，updated_at 表示实际更新时间，不能固定伪装成 12:00。未来日期不会作为默认日报展示。

## 资讯公共字段

必填：
- id：1—128 位英文字母、数字、下划线、冒号或连字符；全局唯一，同日修订保持不变。
- title：标题，非空字符串。
- summary：摘要，非空字符串。
- collected_at：带时区 ISO 8601 收录时间。

可选：
- tags：非空字符串数组。
- sources：对象数组，每项 name 必填、url 可省略。
- original_url：原文链接。
- published_at：原文发布时间，带时区 ISO 8601。
- image：src、alt 必填，caption 可选。src 支持 HTTPS URL 或 assets/ 下站内 SVG/PNG/JPEG/WebP/AVIF。
- layout：standard（默认）或 wide，不统一卡片高度。

正文作为纯文本渲染，支持换行，不解析 HTML。所有外部链接只接受 HTTPS，不接受脚本、data URL、凭证 URL 或协议相对 URL。图片须有替代文本，并核实引用条件。

## 各栏目扩展字段

以下文本扩展字段可省略、为 null 或为空字符串，不生成空标签。

AI 资讯：
- update：更新内容
- impact：实际影响
- conditions：使用条件或限制

产品发现：
- core_features：核心功能或玩法
- recommendation：推荐理由
- experience_url：体验链接
- heat：可选对象，包含可选文本 label、evidence
- replication_difficulty：复刻难度
- ideas：衍生创意

创意交互：
- author：可选对象，name 为原作者名称，url 为作者主页；至少提供有效名称或有效主页。name 若提供须为非空文本；url 可省略、null 或空字符串。
- interaction_mechanism：交互机制
- creative_highlights：创意亮点
- implementation：实现方式
- replication_difficulty：复刻难度
- application_ideas：应用灵感
- demo_url：演示链接
- source_code_url：源码链接

创意交互可以是独立视觉效果、动效、拟物/手势/物理机制或实验，不要求完整产品或高热度。可以只提供公共必填字段；未知作者、技术细节、源码和演示链接不要编造。

商业机会：
- demand：需求
- evidence：需求证据
- entry_point：切入方向
- difficulty：实现难度
- monetization：变现潜力

## 信息源配置

config/sources.json 包含 schema_version:1 和 sources 数组。
条目包括唯一 id、name、HTTPS url、categories、enabled（布尔值）、可选 notes。
categories 可组合 ai、product、creative、business。新增 CodePen、Codrops、Awwwards 为待核查候选，未擅自启用；韩国及全球具体作者由 ChatGPT 持续核查和维护。

## 写入、校验与发布

scripts/update-core.mjs 为合并参考实现；scripts/upsert-issue.mjs 默认只校验，--write 才修改本地文件。
正式流程见 CHATGPT-WRITER.md。日报与索引须处于同一个 Git 提交，使用 expected_sha 防止并发覆盖，不强推。
CI 将正式 data/ 中的 is_test:true 资料视为错误并拒绝发布。测试只能放在 tests/fixtures 或隔离环境，不得为线上验收添加测试日报。
校验失败时继续服务上一版网站。格式校验不代替资讯真实性、隐私及引用权判断。
