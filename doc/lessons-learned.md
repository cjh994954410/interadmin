# 经验库

> 项目特定经验从 `docs/LESSONS.md` 引入。
> 本文件记录 AI agent 在开发过程中积累的模式级经验。

## 记录规范

- **原则性 > 数值性**: 写"为什么错"而非"改了什么值"
- **模式级 > 任务级**: 写"哪种模式容易犯这个犯"
- **可迁移 > 可复制**: 去掉具体变量名和行号后,还能指导决策

## 已有项目经验

见 [docs/LESSONS.md](../docs/LESSONS.md) — 人工积累的项目经验（加字段必改 4 处、Boolean 用 1/0、抽屉底部固定等）。

## Agent 积累经验

（后续开发中自动追加）

### 更新包/部署脚本不得覆盖 .env 文件

**Why**: 2026-06-17 发现 AI 需求报告功能中断，根因是更新包覆盖了 `server/.env`，将真实的 `LLM_API_KEY` 替换为占位符 `your_deepseek_api_key`。`.env` 包含部署环境特有的密钥和配置（JWT_SECRET、API_KEY、数据库地址等），被覆盖后所有依赖这些配置的功能静默失效，且用户看不到明显的配置错误——只有间接的"AI服务调用失败"。

**How to apply**:

1. `.env` 应加入 `.gitignore`，不随代码分发
2. 提供 `.env.example` 作为模板（只含占位符，不含真实密钥）
3. 部署/更新脚本只应创建不存在的 `.env`（若已存在则跳过），或使用 `--no-overwrite` 策略
4. 服务启动时校验关键环境变量是否为占位符值，若是则打印明确警告

### 组件选型优先抄项目内已有实现，不自创

**Why**: 2026-06-17 需求管理的客户/提交人/跟进人三个字段反复修复。第一次将 `a-auto-complete` 改为 `a-select mode="combobox"`，本地通过但生产翻车——选项数组为空时 `combobox` 锁死输入，而 `a-auto-complete` 始终允许自由输入。同样的 Ant Design Vue 版本，生产环境数据加载时序不同就暴露了差异。最终按照用户指示，直接抄 Customers.vue 的营销人员（`a-auto-complete`）和 Dashboard.vue 的关联客户（`a-auto-complete` + `@search`），一把通过。

**How to apply**:

1. 改 UI 组件前先搜索项目内同类场景已有的实现，直接复制其组件选型和参数
2. 不要"顺手改"用户没要求的相邻字段——提交人和跟进人本来不在修改范围，我擅自改了才引入额外风险
3. `a-select mode="combobox"` 在 Ant Design Vue 4 中 options 为空时行为与 `a-auto-complete` 不同，前者不允许自由输入，后者允许。不确定时用项目里已验证过的模式
4. 本地通过 ≠ 生产通过——组件的边界行为（空数据、加载中、网络慢）需要单独验证

### Agent 清理代码时可能误删相邻声明

**Why**: 让 vue-quick-fix agent 删除不再使用的 `filterCustomerOption` 函数，结果它把相邻的 `const personOptions = ref([])` 也删了。agent 做"清理"类操作时容易过度——它把同一片 ref 声明区当成了清理对象。生产直接报 `ReferenceError: personOptions is not defined`。

**How to apply**: 给 agent 的 prompt 中，删除指令必须明确写出**要保留什么**，不能只说"删掉没用的"。格式示例：`删除 filterCustomerOption 函数（第 X 行到第 Y 行），保留 personOptions、customerOptions 等其他所有 ref 声明。`

### 排错先近后远：从报错源头往外查，不要跳过前端直扑后端

**Why**: AI 报告生成一直 502，排查了 .env → DeepSeek API → Nginx proxy_read_timeout → PM2 重启，花了 6 轮对话。最终根因是 `client/src/api/client.js` 的 axios `timeout: 30000`（30 秒）。AI 生成耗时 20-30 秒，恰好踩线。Nginx 的 502 只是代理层把 axios 超时断连转成了 502——不是根因。

**How to apply**: 前端报 HTTP 错误时，第一步不是看后端日志，而是：

1. 先看前端 HTTP client 的 timeout 配置
2. 再看浏览器 Network 面板的实际耗时
3. 然后才是后端日志和中间代理层
   "502 Bad Gateway"不一定是网关问题——前端 client 自己超时断连后，代理层也会记录为 502。
