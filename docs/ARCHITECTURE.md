# 架构总览

## 技术栈

| 层       | 技术                                     | 版本 |
| -------- | ---------------------------------------- | ---- |
| 前端框架 | Vue 3 Composition API (`<script setup>`) | 3.x  |
| UI 库    | Ant Design Vue 4                         | 4.x  |
| 状态管理 | Pinia                                    | 2.x  |
| 路由     | Vue Router 4                             | 4.x  |
| 构建     | Vite                                     | 5.x  |
| 拖拽     | vuedraggable                             | 4.x  |
| Markdown | marked + DOMPurify                       | -    |
| 后端框架 | Express.js                               | 4.x  |
| 数据库   | MongoDB + Mongoose                       | 7.x  |
| 认证     | JWT (jsonwebtoken + bcryptjs)            | -    |
| 进程管理 | PM2 (生产) / nodemon (开发)              | -    |
| E2E 测试 | Playwright                               | 1.x  |

## 项目结构

```
interadmin/
├── client/                          # 前端 Vue 3 SPA
│   ├── src/
│   │   ├── api/                     # API 调用封装
│   │   │   ├── client.js            # Axios 实例 (baseURL: /api)
│   │   │   ├── helpers.js           # extractData, extractPagination
│   │   │   └── index.js             # 所有 API 函数
│   │   ├── components/
│   │   │   └── AppLayout.vue        # 全局布局 (侧栏+顶栏+内容区)
│   │   ├── router/index.js          # 路由配置
│   │   ├── stores/
│   │   │   ├── useAuth.js           # 认证状态
│   │   │   └── useDict.js           # 数据字典缓存
│   │   ├── styles/
│   │   │   ├── tokens.css           # 设计令牌 (颜色/间距/阴影)
│   │   │   ├── global.css           # 全局样式 + Ant Design 覆写
│   │   │   └── responsive.css       # 移动端适配
│   │   ├── views/                   # 11 个业务页面
│   │   │   ├── Dashboard.vue        # 仪表盘
│   │   │   ├── Requirements.vue     # 需求管理
│   │   │   ├── Customers.vue        # 客户营销
│   │   │   ├── Deployments.vue      # 部署跟踪
│   │   │   ├── Ops.vue              # 存量管理
│   │   │   ├── Materials.vue        # 测试物料
│   │   │   ├── Partners.vue            # 服务对接
│   │   │   ├── Erp.vue              # ERP开发
│   │   │   ├── Admin.vue            # 系统管理
│   │   │   ├── Manual.vue           # 部署使用手册
│   │   │   ├── KnowledgeBase.vue    # 业务知识库
│   │   │   ├── Login.vue            # 登录
│   │   │   └── Profile.vue          # 个人设置
│   │   ├── App.vue                  # 根组件
│   │   └── main.js                  # 入口 (dayjs locale, Antd 注册)
│   ├── dist/                        # 生产构建输出
│   └── vite.config.js               # Vite 配置 (proxy, dedupe, manualChunks)
├── server/
│   ├── src/
│   │   ├── app.js                   # Express 入口 (中间件/路由/静态文件)
│   │   ├── config.js                # 配置 (JWT/DB/密码/分页)
│   │   ├── logger.js                # 日志 (Winston)
│   │   ├── middleware/
│   │   │   ├── auth.js              # JWT 认证 + 权限中间件
│   │   │   └── rateLimit.js         # 限流 (已废弃)
│   │   ├── models/                  # Mongoose 模型 (12个)
│   │   │   ├── AuditLog.js          # 操作日志
│   │   │   ├── Bank.js              # 银行
│   │   │   ├── CalendarEvent.js     # 日程
│   │   │   ├── Customer.js          # 客户
│   │   │   ├── Deployment.js        # 部署
│   │   │   ├── Dict.js              # 数据字典
│   │   │   ├── ErpIntegration.js    # ERP
│   │   │   ├── ManualSection.js     # 手册/知识库 (type: manual/knowledge)
│   │   │   ├── Material.js          # 物料
│   │   │   ├── OpsCustomer.js       # 存量管理客户
│   │   │   ├── Requirement.js       # 需求
│   │   │   ├── SystemConfig.js      # 系统配置
│   │   │   └── User.js              # 用户
│   │   ├── routes/                  # API 路由 (16个)
│   │   │   ├── auth.js              # 登录/登出/改密
│   │   │   ├── users.js             # 用户管理
│   │   │   ├── requirements.js      # 需求 CRUD
│   │   │   ├── customers.js         # 客户 CRUD + 转部署
│   │   │   ├── deployments.js       # 部署 CRUD + 上线
│   │   │   ├── ops.js               # 运维 CRUD + 台账 + 导入
│   │   │   ├── materials.js         # 物料 CRUD + 借出/归还
│   │   │   ├── partners.js             # 合作伙伴 CRUD
│   │   │   ├── erp.js               # ERP CRUD
│   │   │   ├── calendar.js          # 日程 CRUD
│   │   │   ├── config.js            # 系统配置
│   │   │   ├── dict.js              # 数据字典
│   │   │   ├── logs.js              # 操作日志
│   │   │   ├── recycle.js           # 回收站
│   │   │   ├── stats.js             # 统计 (聚合查询)
│   │   │   ├── notifications.js     # 通知
│   │   │   ├── manual.js            # 手册/知识库 CRUD
│   │   │   └── report.js            # AI 报告生成
│   │   └── utils/
│   │       ├── paginate.js          # 服务端分页 (limit cap: 1000)
│   │       ├── export.js            # CSV 导出
│   │       └── response.js          # 响应格式
│   ├── public/uploads/              # 上传文件
│   ├── start-dev.js                 # 开发环境启动 (内存 MongoDB + 种子)
│   └── seed-manual.js               # 手册/知识库数据导入
├── e2e/
│   └── smoke-test.spec.js           # Playwright 前端冒烟测试 (11页)
├── test-full.js                     # API 全量测试 (116项)
└── docs/                            # 本文档
```

## 数据流

```
浏览器 → Nginx (80/443) → Express (3000)
         ├── 静态文件: /www/.../client/dist/
         └── API: /api/* → Express 路由 → MongoDB
```

## 关键设计决策

1. **服务端分页**: 使用 `paginate.js` 工具函数，默认 20 条/页，最大 1000
2. **抽屉底部固定**: 全局 CSS `.ant-drawer-body` flex column + `drawer-scroll` 内容区
3. **看板/列表切换**: 使用 `a-radio-group` + `v-if` 条件渲染
4. **移动端看板手风琴**: `display:none` / `.show-col { display:block }` + `min-height:50vh`
5. **Boolean 字段**: 前端用 `value="1"/"0"` + `openDetail` 转换，Mongoose 自动转 Boolean
6. **手册/知识库**: 共用 `ManualSection` 模型，通过 `type` 字段区分
7. **部署→存量管理**: go-live 接口自动创建 OpsCustomer，携带 6 个字段
