# InterAdmin — 企业内部管理系统样板间

> Vue 3 + Express + MongoDB 全栈企业内部管理系统模板，开箱即用，11 个业务模块覆盖客户管理、项目跟踪、物料库存、ERP 集成等场景。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Vue 3](https://img.shields.io/badge/Vue-3.x-42b883?logo=vue.js)](https://vuejs.org/)
[![Ant Design Vue 4](https://img.shields.io/badge/Ant%20Design%20Vue-4.x-0170FE?logo=ant-design)](https://antdv.com/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.x-47A248?logo=mongodb)](https://www.mongodb.com/)
[![Vite](https://img.shields.io/badge/Vite-5.x-646CFF?logo=vite)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?logo=node.js)](https://nodejs.org/)

## 功能特性

| 模块           | 功能                                                                 |
| -------------- | -------------------------------------------------------------------- |
| 仪表盘         | SVG 趋势图 + 环形图 + 柱状图 + 本周日程 + 通知铃铛                   |
| 需求管理       | 5 列拖拽看板、服务端分页、AI 报告生成 (DeepSeek)、CSV 批量导入       |
| 客户营销       | 4 列拖拽看板、跟进记录 Timeline、一键转为部署                        |
| 部署跟踪       | 4 列拖拽看板、7 项 Checklist、上线自动创建存量客户                   |
| 存量管理       | 卡片/列表双视图、多维筛选、运维台账 Timeline、CSV 导入去重           |
| 测试物料       | 借出/归还/附件管理、状态跟踪                                         |
| 服务对接       | 可展开卡片、对接步骤/启动路径/常见问题/物料管理                      |
| ERP 开发       | 卡片/列表双视图、API 功能/对接客户/版本记录                          |
| 系统管理       | 用户权限矩阵、数据字典、操作日志、回收站、系统配置                   |
| 部署使用手册   | Markdown 渲染、目录导航、代码高亮                                    |
| 业务知识库     | Q&A 管理、分类折叠、Markdown 编辑                                    |

## 截图

<!-- TODO: add screenshots -->

> 后续版本将补充各模块截图。欢迎提交 PR 贡献截图。

## 快速开始

```bash
git clone https://github.com/wang-yuancheng133/interadmin.git
cd interadmin
```

### 一键启动（推荐）

后端使用内存 MongoDB，无需安装数据库：

```bash
# 终端 1：后端 (端口 3000)
cd server && node start-dev.js

# 终端 2：前端 (端口 5173)
cd client && npx vite --port 5173
```

打开 `http://localhost:5173`，使用默认账号登录：`admin` / `Admin@2026`

### 使用外部 MongoDB

```bash
cp server/.env.example server/.env
# 编辑 server/.env，设置 JWT_SECRET 和 MONGODB_URI
cd server && npm install
npm run dev          # nodemon 热重载
```

## 项目结构

```
interadmin/
├── client/                  # Vue 3 SPA 前端
│   ├── src/
│   │   ├── api/             # API 调用封装 (Axios)
│   │   ├── components/      # 共享组件 (布局、权限管理、字典管理)
│   │   ├── router/          # Vue Router 路由配置
│   │   ├── stores/          # Pinia 状态管理 (认证、字典缓存)
│   │   ├── styles/          # CSS 设计令牌 + 全局样式 + 响应式
│   │   └── views/           # 11 个业务页面 + 登录 + 个人设置
│   └── vite.config.js       # Vite 配置 (代理、别名、分包)
├── server/                  # Express 后端
│   ├── src/
│   │   ├── middleware/       # JWT 认证 + 权限检查 + 限流
│   │   ├── models/           # Mongoose 模型 (12 个)
│   │   ├── routes/           # API 路由 (16 个)
│   │   ├── services/         # LLM 调用、知识库、DOCX 生成
│   │   ├── utils/            # 分页、导出、响应格式
│   │   ├── app.js            # Express 入口
│   │   └── config.js         # 集中配置
│   ├── public/uploads/       # 上传文件目录
│   ├── start-dev.js          # 快速开发启动脚本 (内存 MongoDB + 种子数据)
│   └── .env.example          # 环境变量模板
├── e2e/                      # Playwright 端到端测试
├── docs/                     # 项目文档
│   ├── FEATURES.md           # 功能详情
│   ├── ARCHITECTURE.md       # 架构总览
│   ├── DEVELOPMENT.md        # 开发指南
│   ├── DEPLOYMENT.md         # 部署指南
│   └── API.md                # API 文档
└── CLAUDE.md                 # Claude Code AI 指引
```

## 技术栈

| 层       | 技术                       | 说明                      |
| -------- | -------------------------- | ------------------------- |
| 前端框架 | Vue 3 Composition API      | `<script setup>` 语法     |
| UI 组件  | Ant Design Vue 4           | 企业级 UI 库              |
| 状态管理 | Pinia 2                    | 轻量状态管理              |
| 路由     | Vue Router 4               | SPA 路由                  |
| 构建     | Vite 5                     | 极速开发/构建             |
| 拖拽     | vuedraggable 4             | 看板拖拽                  |
| Markdown | marked + DOMPurify         | 手册/知识库渲染           |
| 后端     | Express.js 4               | Node.js 框架              |
| 数据库   | MongoDB + Mongoose 7       | 文档数据库                |
| 认证     | JWT + bcryptjs             | Bearer Token 认证         |
| AI 增强  | DeepSeek API (可选)        | AI 报告生成、知识库问答   |
| 测试     | Vitest + Playwright + Supertest | 单元/集成/E2E         |

## 环境变量

```bash
cp server/.env.example server/.env
```

| 变量               | 必填 | 说明                        | 默认值                               |
| ------------------ | ---- | --------------------------- | ------------------------------------ |
| `JWT_SECRET`       | 是   | JWT 签名密钥 (64 字节 hex)  | -                                    |
| `DEFAULT_PASSWORD` | 是   | 新建用户默认密码            | -                                    |
| `MONGODB_URI`      | 否   | MongoDB 连接串              | `mongodb://localhost:27017/interadmin` |
| `PORT`             | 否   | 服务端口                    | `3000`                               |
| `NODE_ENV`         | 否   | 运行环境                    | `development`                        |
| `CORS_ORIGIN`      | 否   | CORS 允许的来源             | `http://localhost:5173`              |
| `LOG_LEVEL`        | 否   | 日志级别                    | `info`                               |
| `LLM_API_KEY`      | 否   | AI 功能 API Key (DeepSeek)  | -                                    |
| `LLM_API_URL`      | 否   | AI API 地址                 | `https://api.deepseek.com/v1/...`    |
| `LLM_MODEL`        | 否   | AI 模型名称                 | `deepseek-chat`                      |
| `SENTRY_DSN`       | 否   | Sentry 错误监控 DSN         | -                                    |

## 部署

```bash
# 构建前端
cd client && npm install && npm run build

# 启动后端
cd server && npm install --production
pm2 start src/app.js --name interadmin
```

详见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 测试

```bash
# API 全量测试
cd server && npm test

# 前端 E2E 冒烟测试
npx playwright test e2e/smoke-test.spec.js
```

## 使用 Claude Code

项目包含 `CLAUDE.md` 文件，为 Claude Code 提供完整的项目上下文：

```bash
claude    # Claude Code 自动读取 CLAUDE.md
```

CLAUDE.md 包含：架构要点、开发命令、关键约定、重要文件索引、代码审查规则。

## 贡献

欢迎提交 Issue 和 Pull Request。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## License

MIT — 详见 [LICENSE](LICENSE)。Copyright (c) 2026 wang-yuancheng133
