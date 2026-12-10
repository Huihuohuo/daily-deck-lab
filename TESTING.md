# Daily Deck Lab 测试说明

本仓库只验证 GitHub 内容写入 → GitHub Pages 自动发布 → 页面显示新数据，不接入正式日报、不创建定时任务、不使用隐私数据。

## 部署
在 Settings → Pages 中选择 Deploy from a branch，分支 main，目录 /(root)，保存一次。
预期站点地址：https://huihuohuo.github.io/daily-deck-lab/
该地址在 Pages 发布成功前不可用。

## 数据
数据文件：main 分支根目录 data.json。
- updated_at：带时区的 ISO 8601 时间字符串
- version：从 1 开始递增的整数
- message：测试文本字符串

页面同源 fetch 读取 data.json，使用 cache: no-store 和时间戳查询参数，每 30 秒读取一次，也可点击“重新读取”。
时间戳用来绕过缓存，不能加速尚未完成的 Pages 构建与发布。

## 后续普通 Chat 测试
请使用当前聊天环境实际可用的 GitHub 已连接应用工具，读取 Huihuohuo/daily-deck-lab 的 main 分支 data.json；
保留字段结构，将 version 加 1，将 updated_at 更新为当前带时区时间，将 message 改为唯一测试内容；
将修改提交到 main。只修改 data.json，不修改网页、不手动触发部署。
如果没有文件写入工具，明确报告能力限制，不声称更新成功。
记录提交 SHA。等待 GitHub Pages 自动发布后，打开站点，确认三个字段与提交内容一致。
如应用只能创建 PR，必须先合入 main 才会进入发布流程；仅创建 PR 不算完成更新。

## 验收与边界
- 当前 Codex 的写入权限不能证明普通 Chat 有同样的工具或权限，必须在目标环境实测。
- Pages 发布存在延迟，自动读取不代表即时发布。
- 全部数据公开，不能存放个人隐私、API 密钥或令牌。
- GitHub Pages 及相关构建受 GitHub 服务可用性与免费额度限制。
- Pages 启用后，构建和访问由 GitHub 托管，不需要本地电脑持续运行，也不需要付费 API。
- 本次不建立定时触发器；“可从聊天写入”本身不代表每天无人值守更新。
