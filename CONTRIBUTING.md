# 贡献指南

感谢你考虑为 InterAdmin 贡献代码！这是一个企业内部管理系统模板，欢迎任何形式的贡献。

## 行为准则

- 保持友善和专业
- 尊重不同观点和经验
- 专注于对项目有益的内容
- 对新人保持耐心

## 如何贡献

### 报告 Bug

1. 在 Issues 页面搜索确认 Bug 未被报告过
2. 使用 Bug Report 模板创建 Issue
3. 描述清晰：期望行为、实际行为、复现步骤、环境信息

### 提出新功能

1. 在 Issues 页面搜索确认相同功能未被提出
2. 使用 Feature Request 模板创建 Issue
3. 描述使用场景：谁需要这个功能？解决什么问题？

### 提交代码

#### 开发环境设置

```bash
git clone https://github.com/wang-yuancheng133/interadmin.git
cd interadmin

# 安装依赖
cd server && npm install
cd ../client && npm install
cd ..

# 启动开发环境
# 终端 1: 后端
cd server && node start-dev.js    # 内存 MongoDB + 种子数据，端口 3000

# 终端 2: 前端
cd client && npx vite --port 5173  # Vite 开发服务器，端口 5173
```

浏览器打开 `http://localhost:5173`，登录 `admin` / `Admin@2026`

#### 分支工作流

1. **Fork** 本仓库
2. 从 `main` 分支创建特性分支：`git checkout -b feat/my-feature`
3. 编写代码并测试
4. 使用约定式提交格式提交：

```bash
git commit -m "feat: 添加批量审批功能"
git commit -m "fix: 修复看板拖拽后状态未更新"
git commit -m "docs: 补充 API 文档示例"
```

提交类型：`feat` / `fix` / `refactor` / `docs` / `test` / `chore` / `perf` / `ci`

5. 推送到你的 Fork：`git push -u origin feat/my-feature`
6. 创建 Pull Request 到 `main` 分支

#### PR 检查清单

提交 PR 前确认：

- [ ] 代码通过 linter 检查
- [ ] 运行现有测试确保无回归
- [ ] 新功能有对应的测试覆盖
- [ ] 更新了相关文档（如有 API 变更）
- [ ] 无硬编码密钥或凭据
- [ ] 无 console.log 或调试代码
- [ ] 前端构建通过：`cd client && npm run build`

#### 代码规范

- **后端**: 遵循项目现有风格。详见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- **前端**: Vue 3 Composition API (`<script setup>`)，组件用 PascalCase
- **加字段时**：必须同时修改 Model → Route → Template → Script 四处
- **分页**: 使用 `paginate.js` 工具函数，limit cap 1000
- **错误处理**: 所有 catch 块必须有类型限定和日志记录

#### 测试

```bash
# 后端单元测试
cd server && npm test

# E2E 测试 (需要两个终端分别启动后端和前端)
cd server && node start-dev.js        # 终端 1
cd client && npx vite --port 5173     # 终端 2 (可选，仅测试后端可跳过)
npx playwright test e2e/smoke-test.spec.js  # 终端 3
```

## 文档贡献

文档位于 `docs/` 目录：
- `FEATURES.md` — 功能详情
- `ARCHITECTURE.md` — 架构总览
- `DEVELOPMENT.md` — 开发指南
- `DEPLOYMENT.md` — 部署指南
- `API.md` — API 文档

文档使用 Markdown 格式。欢迎修正错误、补充遗漏、翻译英文版本。

## 使用 Claude Code 开发

项目包含 `CLAUDE.md` 提供完整的 AI Agent 上下文：

```bash
claude    # Claude Code 自动读取 CLAUDE.md
```

CLAUDE.md 包含：架构要点、关键约定、重要文件索引、代码审查规则。使用 AI 辅助开发前建议先阅读。

## 寻求帮助

- 在 Issues 中提问
- 查看 [docs/](docs/) 目录中的项目文档

## 许可证

贡献的代码自动以 MIT 许可证发布。详见 [LICENSE](LICENSE)。
