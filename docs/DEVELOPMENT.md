# 开发指南

## 环境要求

- Node.js ≥ 18
- MongoDB (开发环境用内存版，不需要安装)
- Git Bash (Windows)

## 本地启动

```bash
# 终端 1：后端
cd server
node start-dev.js
# → 启动内存 MongoDB + 种子数据 + Express on :3000

# 终端 2：前端
cd client
npm install
npx vite --port 5173
# → Vite 开发服务器 on :5173，代理 /api → :3000
```

浏览器打开 `http://localhost:5173`，登录 `admin` / `Admin@2026`

## 开发规范

### 新增字段 Checklist（CRITICAL）

历史上最常犯的 Bug——加字段必须改 4 个地方：

1. **Server Model**: `server/src/models/Xxx.js` — 加 Mongoose schema 字段
2. **Server Route**: `server/src/routes/Xxx.js` — POST 解构 + PUT fields 数组都要加
3. **Client Template**: `client/src/views/Xxx.vue` — 创建弹窗 + 详情抽屉都要加
4. **Client Script**: `form` reactive + `saveDetail()` + `handleSubmit()` payload

### 组件规范

| 场景          | 使用                       | 备注                                 |
| ------------- | -------------------------- | ------------------------------------ |
| 下拉选择+输入 | `a-select mode="combobox"` | 点开显示全部，输入匹配，回车自定义   |
| 多选标签      | `a-select mode="tags"`     | 银行/ERP 等数组字段                  |
| 模糊搜索      | `a-auto-complete`          | 仅需输入匹配时使用                   |
| 日期选择      | `a-date-picker`            | 必须用 dayjs 对象，openDetail 里转换 |
| Boolean 切换  | `a-select value="1"/"0"`   | 不直接绑 Boolean                     |

### 服务端分页

```javascript
// 路由中
const result = await paginate(Model, req.query, {
  exactFilters: ["status", "isPaid"],
  searchFields: ["name", "customerName"],
});

// 前端中
const res = await api.xxx.list({ page, limit });
const data = extractData(res);
const pg = extractPagination(res); // { page, limit, total, totalPages }
```

### 生产构建

```bash
cd client && npx vite build   # 生成 dist/
```

### 打包更新

```bash
# 本地
rm -rf deploy_temp && mkdir -p deploy_temp/server/src deploy_temp/client/dist
cp -r server/src/* deploy_temp/server/src/
cp -r client/dist/* deploy_temp/client/dist/
cd deploy_temp && tar -czf ../update.tar.gz . && cd .. && rm -rf deploy_temp

# 服务器
cd /path/to/interadmin && tar -xzf update.tar.gz && pm2 restart all
```

## 测试

```bash
# API 全量测试 (116项)
node test-full.js

# 前端冒烟测试 (11页)
npx playwright test e2e/smoke-test.spec.js

# 仅测特定页面
npx playwright test e2e/smoke-test.spec.js -g "需求|存量"
```

## 常见问题

| 问题                         | 原因                 | 解决                                             |
| ---------------------------- | -------------------- | ------------------------------------------------ |
| `t.locale is not a function` | dayjs locale 未加载  | main.js 加 `dayjs.locale('zh-cn')` + Antd locale |
| `加载失败`                   | 前端 API 调用异常    | 检查 `extractPagination` 是否导入                |
| 429 Too Many Requests        | Nginx 反代时 IP 限流 | 已移除全局限流                                   |
| DatePicker 空白              | 值不是 dayjs 对象    | `openDetail` 里 `dayjs(item.date)`               |
| 看板只显示 20 条             | 服务端默认 limit 20  | 传 `{ page, limit:500 }`                         |
