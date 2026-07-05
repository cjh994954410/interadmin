# 代码地图

> AI 接到任务后先读本文件(10秒)。细节深入 CLAUDE.md。

## 目录结构

```
client/src/      ← Vue 3 前端 (Ant Design Vue 4 + Pinia)
  views/         ← 11 个业务模块页面
  components/    ← 通用组件 (AppLayout 等)
  stores/        ← Pinia (useAuth, useDict)
  styles/        ← tokens.css + global.css + responsive.css
server/src/      ← Express 后端
  routes/        ← API 端点
  middleware/    ← auth.js (JWT + 权限)
  utils/         ← paginate.js (通用分页)
e2e/             ← Playwright 冒烟测试 (11 页)
```

## 关键入口

| 入口     | 文件                             | 说明                    |
| -------- | -------------------------------- | ----------------------- |
| 路由     | client/src/router/               | Vue Router 配置         |
| API      | server/src/routes/               | Express 路由            |
| 认证     | server/src/middleware/auth.js    | JWT + requirePermission |
| 分页     | server/src/utils/paginate.js     | limit cap 1000          |
| 设计令牌 | client/src/styles/tokens.css     | 颜色/间距/字体          |
| 移动端   | client/src/styles/responsive.css | 768px 断点              |
