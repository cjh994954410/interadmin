# InterAdmin — Reusable Knowledge Base

> 面向 AI Agent 和开发者，提取可复用的模块、模式、经验、避坑指南。
> 按适用场景分类，每项标注复用难度和依赖。

---

## 一、可复用架构模式

### 1.1 Express + Mongoose CRUD 模板

**文件模板**：`server/src/routes/{module}.js`

```js
// 列表（分页+搜索+过滤）
router.get("/", auth, requirePermission("module", "view"), async (req, res) => {
  const result = await paginate(Model, req.query, {
    exactFilters: ["status", "type"],
    booleanFilters: ["isPaid"],
    searchFields: ["name", "description"],
  });
  response.success(res, result);
});

// 创建
router.post(
  "/",
  auth,
  requirePermission("module", "edit"),
  async (req, res) => {
    const doc = new Model(req.body);
    await doc.save();
    await logAction(
      req.userId,
      "module",
      "create",
      `创建: ${doc.name}`,
      req.ip,
    );
    response.created(res, doc);
  },
);

// 更新
router.put(
  "/:id",
  auth,
  requirePermission("module", "edit"),
  async (req, res) => {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    response.success(res, doc);
  },
);

// 软删除
router.put(
  "/:id/delete",
  auth,
  requirePermission("module", "edit"),
  async (req, res) => {
    await Model.findByIdAndUpdate(req.params.id, { deleted: true });
    response.success(res, { message: "已删除" });
  },
);

// 批量操作
router.post(
  "/batch",
  auth,
  requirePermission("module", "edit"),
  async (req, res) => {
    const { ids, action, value } = req.body;
    let update = action === "delete" ? { deleted: true } : { [action]: value };
    await Model.updateMany({ _id: { $in: ids } }, update);
    response.success(res, { message: "成功" });
  },
);
```

| 复用条件 | 说明                                        |
| -------- | ------------------------------------------- |
| 依赖     | `paginate.js`, `auth` 中间件, `response.js` |
| 难度     | ⭐ 低 — 复制改 Model 名和 searchFields      |
| 适用     | 任何 Express + Mongoose 管理系统            |

### 1.2 Vue 3 列表+看板双视图模式

**文件模板**：`client/src/views/{Module}.vue`

```
action-bar（新建/搜索/导入/视图切换 radio-group）
  ├── 看板视图: KanbanBoard 组件（draggable 列）
  ├── 列表视图: a-table（分页+搜索+批量操作）
  ├── 创建弹窗: a-modal + a-form
  ├── 详情抽屉: a-drawer（表单+TImeline台账+附件）
  └── 批量操作栏: 黄色条件条（已选N项 | 删除 | 改状态）
```

| 复用条件 | 说明                                       |
| -------- | ------------------------------------------ |
| 依赖     | Ant Design Vue 4, vuedraggable             |
| 难度     | ⭐⭐ 中 — 看板列定义和拖拽逻辑需按业务调整 |
| 适用     | 任何有状态流转的管理系统                   |

### 1.3 权限矩阵系统

三层权限模型：`hidden(-1) < view(0) < edit(1)`

```
User.permissions = {
  dashboard: "edit",
  requirements: "view",
  customers: "edit",
  ...
  admin: "hidden",
}
```

| 组件                               | 位置                            | 作用             |
| ---------------------------------- | ------------------------------- | ---------------- |
| `requirePermission(module, level)` | `server/src/middleware/auth.js` | API 路由守卫     |
| `routePermMap`                     | `client/src/router/index.js`    | 前端路由守卫     |
| `menuItems` computed               | `AppLayout.vue`                 | 侧边栏显示/隐藏  |
| PermissionEditor 组件              | `client/src/components/admin/`  | 管理后台权限配置 |

| 复用条件 | 说明                           |
| -------- | ------------------------------ |
| 依赖     | JWT 中间件, User model         |
| 难度     | ⭐⭐ 中 — 模块列表需按业务定制 |
| 适用     | 任何多角色管理系统             |

### 1.4 httpOnly Cookie JWT 认证

```
登录 → Set-Cookie: token=xxx; HttpOnly; SameSite=Strict; Max-Age=7d
认证 → req.cookies?.token || req.headers.authorization
登出 → Clear-Cookie + POST /api/auth/logout
```

| 关键点     | 说明                                                |
| ---------- | --------------------------------------------------- |
| 双通道兼容 | 优先 cookie，回退 Authorization header              |
| 旧用户迁移 | 前端检测 localStorage 旧 token → 设 isLoggedIn flag |
| CSRF 防护  | Origin/Referer 头校验                               |
| 依赖       | `cookie-parser`, `jsonwebtoken`, `bcryptjs`         |

---

## 二、可复用前端组件

### 2.1 KanbanBoard.vue

**位置**：`client/src/components/requirements/KanbanBoard.vue`

```
Props:  columns (reactive array)
Emit:   open-detail(item), refresh
```

- 5 列拖拽看板，基于 vuedraggable
- 列头背景色 + 计数 badge
- 卡片颜色标签（优先级/受阻/滞后）
- `animation="300"` 拖拽过渡

| 复用 | 改 columns 定义（key/label/color）即可用于任何模块 |
| ---- | -------------------------------------------------- |
| 依赖 | vuedraggable, @ant-design/icons-vue                |

### 2.2 GlobalSearch.vue

**位置**：`client/src/components/GlobalSearch.vue`

```
胶囊搜索框 → 输入 → 300ms 防抖 → GET /api/search?q= → 下拉按模块分组
```

| 复用 | 改 MODULES 定义（key/label/route/searchFields） |
| ---- | ----------------------------------------------- |
| 依赖 | 后端 `/api/search` 端点                         |

### 2.3 批量操作 UI 模式

```
a-table :row-selection + selectedRowKeys ref
条件 div.batch-bar（黄色背景，选中时出现）
  已选N项 | 批量删除 | a-select 改状态 | 取消
```

| 关键 | 每个视图独立写 batchDelete/batchChangeStatus 函数 |
| ---- | ------------------------------------------------- |
| 注意 | 函数名必须匹配该视图的实际 fetch 函数名           |

### 2.4 月报模式

```
后端: GET /api/{module}/monthly-report?year=&month=
前端: 月报按钮 → a-modal（上月/下月切换 + a-table）
```

| 复用 | 复制 customers.js 的 monthly-report 端点，改 Model 和字段名 |
| ---- | ----------------------------------------------------------- |

---

## 三、关键经验教训

### 3.1 布局重构陷阱 ⚠️

**事件**：将 AppLayout 从每个页面提出到 App.vue 根层时，Login 页也被包进了侧边栏。

**根因**：没有给 Login 路由特殊处理。

**正确做法**：

```html
<template v-if="$route.name === 'Login'">
  <router-view />
</template>
<AppLayout v-else>
  <router-view v-slot="{ Component, route }">
    <Transition name="page">
      <component :is="Component" :key="route.fullPath" />
    </Transition>
  </router-view>
</AppLayout>
```

**教训**：布局重构必须检查所有路由，特别是登录/404 等特殊页面。

### 3.2 脚本批量修改的风险 ⚠️

**事件**：用 `node -e` 脚本替换模板时，正则匹配不精确导致：

- 函数体被误删（`trendBarH` 变空函数）
- 残留死代码（`fetchCalendar` 引用已移除的函数）
- 重复代码（batch-bar 插入两次）

**正确做法**：

- 每次脚本修改后立即 `npx vite build` 验证
- 用 `git diff` 检查精确变更
- 关键函数用唯一锚点匹配，不用模糊正则

### 3.3 缓存时间的权衡 ⚠️

**事件**：stats 缓存设 60s，数据更新后刷新图表不变。

**教训**：内部管理系统用 10-15s 短缓存，平衡性能和实时性。Cache-Control 头比 node-cache 更简单。

### 3.4 批量操作函数名不匹配 ⚠️

**事件**：批量操作后刷新列表调 `fetchData()`，但各视图实际函数名是 `fetchCustomers()`/`fetchDeployments()`/`fetchOps()` 等，导致静默失败。

**教训**：生成批量代码时，必须逐个视图确认实际的 fetch 函数名。

### 3.5 DOCX 生成字体兼容 ⚠️

**事件**：GB/T 9704 公文格式使用 SimHei(黑体)/KaiTi(楷体)/FangSong(仿宋)，这些字体在非 Windows 系统可能不存在。

**教训**：DOCX 中指定字体名即可，Word 打开时会用系统字体回退。不要在服务端嵌入字体文件。

---

## 四、通用工具函数

### 4.1 paginate.js — 通用分页

```js
// 一行调用获得：分页+精确过滤+布尔过滤+文本搜索+排序
const result = await paginate(Model, req.query, {
  exactFilters: ["status", "type"], // 精确匹配
  booleanFilters: ["isPaid"], // 布尔值自动转换
  searchFields: ["name", "description"], // $regex 搜索（自动转义）
  populate: [{ path: "createdBy", select: "name" }], // 关联查询
});
// 返回: { data, pagination: { page, limit, total } }
```

| 文件 | `server/src/utils/paginate.js` |
| ---- | ------------------------------ |
| 复用 | 任何 Mongoose 项目，零修改     |

### 4.2 response.js — 统一响应格式

```js
response.success(res, data); // 200
response.created(res, data); // 201
response.fail(res, "错误消息"); // 500
response.fail(res, "参数错误", 400); // 400
```

| 文件 | `server/src/utils/response.js` |
| ---- | ------------------------------ |
| 复用 | 任何 Express 项目              |

### 4.3 logger.js — 结构化日志

基于 pino，开发环境 pino-pretty 彩色输出，生产 JSON。外部 API 不变（`logger.info(msg, meta)`）。

| 文件 | `server/src/logger.js` |
| ---- | ---------------------- |
| 依赖 | pino, pino-pretty      |

### 4.4 安全方案清单

| 措施                                                             | 文件                                                 |
| ---------------------------------------------------------------- | ---------------------------------------------------- |
| 登录暴力破解防护（IP 限流 + 渐进延迟 + 账户锁定 + dummy bcrypt） | `server/src/routes/auth.js`                          |
| JWT httpOnly Cookie + CSRF Origin 检测                           | `server/src/app.js`, `server/src/middleware/auth.js` |
| express-rate-limit 全局限流                                      | `server/src/app.js`                                  |
| zod 输入校验中间件                                               | `server/src/middleware/validate.js`                  |
| 错误信息不泄露（err.message 不返前端）                           | 所有路由 catch 块                                    |

---

## 五、给 Agent 的操作规范

### 5.1 代码修改前必须

1. 读目标文件 + 同目录至少 2 个兄弟文件（理解模式）
2. Grep 所有调用方（不破坏引用）
3. 跑 `node --check` 语法检查
4. 跑 `node test-full.js` 确认 140 项通过
5. 每次 commit 只包含同一功能的改动

### 5.2 脚本修改必须

1. 先 git stash 保底
2. 用 `git diff --stat` 确认只有目标文件被改
3. 立即 `npx vite build` 验证
4. 失败就 `git checkout --` 回退
5. 绝不混用 bash `node -e` 和中文模板字符串

### 5.3 新功能开发必须

1. 后端端点 → 测试通过
2. API 客户端方法
3. 前端 UI → 构建通过
4. 手动冒烟测试
5. commit

---

## 六、Agent 角色分工参考

| 场景        | 使用 Agent                                 | 说明                  |
| ----------- | ------------------------------------------ | --------------------- |
| 新模块 CRUD | `vue-dev`                                  | 后端路由+前端视图全套 |
| 跨模块重构  | `orchestrator` → `vue-planner` → `vue-dev` | 分阶段迭代            |
| 安全审计    | `security-reviewer`                        | 检查密钥/注入/XSS     |
| 代码审查    | `code-reviewer`                            | 质量/命名/文件大小    |
| 构建修复    | `build-error-resolver`                     | 编译/类型错误         |
| 测试补全    | `tdd-guide`                                | 单元测试编写          |
