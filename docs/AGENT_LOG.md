# Agent Work Log — InterAdmin System Optimization

> From 2026-06-19 to 2026-06-23, 5 phases, 70+ commits.
> Documenting every Agent change learned along the way.

---

## Project: InterAdmin

---

### 做了什么

#### 阶段一：安全加固

- 创建 `.env.example` 模板文件（无真实值），config.js 增加弱密钥启动拦截
- AiChat.vue 用 `marked` + `DOMPurify` 替换手工正则 Markdown 渲染
- 安装 `express-rate-limit`，全局 500次/分钟限流，`app.set("trust proxy", 1)` 支持反代
- JWT Token 从 localStorage 迁移到 httpOnly Cookie + SameSite=Strict，认证中间件双通道兼容，新增登出接口
- 安装 `zod`，创建通用 `validate` 中间件
- 8 处 `err.message` 暴露给前端改为通用提示

#### 阶段二：可维护性提升

- `logger.js` 底层替换为 pino + pino-pretty，补齐 calendar/dict/notifications/stats 4 路由缺失的 logger
- 20 个路由全部接入 `response.success/fail/created`，消除 `res.status().json()` 裸调用
- 提取 `knowledgeService.js`（消除 report.js 和 chat.js 的 100% 重复 `loadKnowledge()`）
- 提取 `llmService.js`（统一 3 处 LLM fetch 调用），chat.js 从 145 行减到 50 行
- 提取 `statusConfig.js` 常量和 `usePersonOptions` composable
- Admin.vue 拆分为 7 个子组件（1291→84 行），Dashboard.vue 拆分为 5 个子组件（1842→620 行），Requirements.vue 接入 KanbanBoard 和 DetailDrawer

#### 阶段三：SAAS 增强

- 新增 `/api/search` 统一搜索端点（7 模块并行 `$regex`，权限过滤），`GlobalSearch.vue` 顶栏胶囊搜索框 + Cmd+K
- 7 模块增加批量操作：新增 Requirements + Erp 的 `POST /batch` 端点，前端 7 视图添加 rowSelection + 批量操作栏

#### 阶段四：测试 + 性能

- 安装 `compression` 中间件，API 响应体积减少 60-80%
- Dashboard 去除 4 个 `list({limit:1000})`（4000 条文档），改用 summary 接口
- stats.js 的 `/summary` 端点从 24 次 `countDocuments` 改为 4 次 `$facet` 聚合
- 添加 Cache-Control 头（10-15s），7 个 MongoDB 复合索引
- 安装 vitest + supertest + nock，编写 knowledgeService（3 tests）+ auth API（4 tests）测试

#### 阶段五：体验打磨

- `@fontsource/inter` 替代 Google Fonts CDN，CSP 移除外部字体域
- 页面切换 Transition 动画（150-180ms 淡入 + 上移），看板拖拽 animation=300
- AppLayout 提升到 App.vue 根层，Login 页特殊处理排除侧边栏
- Sentry 前后端接入（env 控制）

#### 后续增强

- TypeScript 类型定义（`models.d.ts` 13 个 Model 完整类型，`api.d.ts` 响应/分页/搜索类型），tsconfig.json 渐进式迁移
- GitHub Actions CI 流水线（3 job：typecheck → vitest → API 集成 → 构建 → E2E）
- AI 需求报告从 HTML 伪 doc 升级为 DOCX + GB/T 9704 公文格式（A4/3.7cm 页边距/二号标题/三号仿宋正文/图片嵌入）
- 需求管理月报功能（`GET /api/requirements/monthly-report` + 前后端 UI）
- 物料上传修复（全局 Content-Type bug + uploads 目录创建 + 借出显示修复）

---

### 踩了什么坑

#### 1. 全局 Content-Type 覆盖导致文件上传全部 400

**现象**：测试物料上传附件全部报 400，multipart 请求无法被 multer 解析。

**根因**：阶段一在 `client.js` 加了 `headers: { "Content-Type": "application/json" }` 作为 axios 全局默认头。当发送 FormData 时，浏览器本该自动设置 `multipart/form-data; boundary=----...`，但被全局头覆盖为 `application/json`，multer 解析不到 `file` 字段返回 400。

**解法**：去掉 `client.js` 中的全局 `Content-Type` 头。axios 会自动为 JSON 请求设 `application/json`，为 FormData 请求让浏览器自动设正确的 multipart（含 boundary）。

---

#### 2. `mode="out-in"` 导致页面切换后内容空白

**现象**：页面切换后内容区空白，服务器 502，需要刷新才显示。

**根因**：App.vue 的 `<router-view v-slot>` 内使用 `$route` 全局变量时 Vue 编译器报"Component is missing end tag"。修复后改用 v-slot 解构的 `route`，但 Transition 的 `mode="out-in"` 在新组件异步加载时等待离开过渡完成才挂载新组件，期间内容区为空。

**解法**：去掉 `mode="out-in"`，使用默认的同步过渡模式。

---

#### 3. `<router-view v-slot>` 内使用 `$route` 导致组件不渲染

**现象**：页面完全不渲染，Vue 编译器报"Element is missing end tag"。

**根因**：`<router-view v-slot="{ Component }">` 创建了新的作用域，`$route` 在这个作用域内不可用。

**解法**：必须从 v-slot 解构 `route`：`<router-view v-slot="{ Component, route }">`，然后用 `route.fullPath`。

---

#### 4. AppLayout 提升到 App.vue 根层后 Login 页出现侧边栏

**现象**：登录页面出现侧边栏和顶栏，系统管理功能不可见。

**根因**：重构时将所有页面去掉了 `<AppLayout>` 包裹，在 App.vue 统一包了一层。但 Login 页本身不需要 AppLayout，也被包进去了。

**解法**：App.vue 中用 `v-if="$route.name === 'Login'"` 判断，Login 走裸 `<router-view />`，其余走 `<AppLayout>` 包裹。

---

#### 5. 脚本批量替换模板导致函数体被误删

**现象**：Dashboard 趋势图柱状图全部消失，`trendBarH` 函数体为空。

**根因**：用 `node -e` 脚本批量替换模板时，正则 `Math.max(2, (100 * ...` 同时匹配了 ModuleBarWidget 的 `barH` 函数和趋势图的 `trendBarH` 函数体，两者都被删了。

**解法**：从 git 还原 `trendBarH` 原始函数体。以后脚本替换必须用唯一锚点，不依赖模糊正则。

---

#### 6. 残留 `personOptions`/`customerOptions` 死代码导致 Dashboard 初始化崩溃

**现象**：Dashboard 所有图表显示"无数据"，控制台报 `personOptions is not defined`。

**根因**：Dashboard 拆分时将 EventModal 的人员/客户 autocomplete 逻辑移走了，但 onMounted 中的初始化代码没删干净。`personOptions` ref 不存在于 Dashboard 作用域，init 失败阻断了所有数据加载。

**解法**：删除 onMounted 中已移走的 Person/Customer 选项初始化代码块。

---

#### 7. 批量操作 `fetchData()` 函数名不匹配导致静默失败

**现象**：6 个模块的批量删除/改操作报"失败"。

**根因**：脚本生成批量操作刷新代码时统一写了 `fetchData()`，但各视图实际函数名不同：`fetchCustomers()`、`fetchDeployments()`、`fetchOps()`、`fetchMaterials()`、`fetchList()`、`fetchErp()`。调用不存在的函数被 catch 捕获，显示通用"失败"。

**解法**：逐个视图确认实际的 fetch 函数名，替换为正确的函数名。

---

#### 8. 物料列表"借给客户"和"预计归还"列读取不存在的字段

**现象**：借出物料后列表仍显示"库中"、预计归还显示"--"。

**根因**：表格模板直接读 `record.expectedReturn`，但 Material 模型没有顶层 `expectedReturn` 字段，它在 `record.borrowRecords[last].expectedReturn` 里。

**解法**：改为 `record.borrowRecords?.[record.borrowRecords.length - 1]?.expectedReturn`。同时给"借给客户"列加 `&& !returnedAt` 判断，归还后不再显示客户名。

---

#### 9. `catch (_) {}` 空块吞掉 uploads 目录创建失败

**现象**：物料上传 500，uploads/materials 目录不存在但未报警。

**根因**：`materials.js` 的 mkdir 包裹在 `try { ... } catch (_) {}` 中，目录创建失败被静默吞掉，multer 写文件时找不到目录返回 500。

**解法**：catch 块至少加 `logger.warn(...)` 记录错误原因。

---

#### 10. 3 个路由缺 `const logger` 导入，config.js 崩溃阻断登录

**现象**：服务器登录 500，`config.js:47 ReferenceError: logger is not defined`。

**根因**：阶段二改日志格式时，config.js、recycle.js、health.js 的 catch 块中用了 `logger.error(...)` 但从未导入 `const logger = require("../logger")`。平时不触发，部署时 MongoDB 连不上触发 config 查询失败 → 进 catch → logger 未定义 → 进程崩溃。

**解法**：给三个路由补上 `const logger = require("../logger")`。

---

#### 11. PM2 缓存旧代码不更新

**现象**：tar 包已经包含修复的 config.js，但 `pm2 restart` 后错误日志仍然显示旧的 `logger is not defined`。

**根因**：`pm2 restart` 不会清除 Node.js 的 `require` 缓存。PM2 的进程管理器在 `restart` 时可能没有完全杀死旧进程，导致旧模块被复用。

**解法**：用 `pm2 kill` 彻底杀掉所有 PM2 进程再重新 `pm2 start`。或者 `pm2 delete` 再 `pm2 start`。

---

#### 12. bash 命令行中 `node -e` 混用 JS 模板字符串和中文

**现象**：`node -e "var x = \`中文 ${name}\`"` 执行时报语法错误。

**根因**：反引号和 `${}` 被 bash 先解释为命令替换，传入 Node 的代码已损坏。

**解法**：复杂 Node.js 脚本先 `Write` 到 `.js` 文件，再 `node scripts/xxx.js` 执行。绝不在 `bash -c "node -e ..."` 中混用 JS 模板字符串和中文。

---

#### 13. `v-model` 不能用在 prop 上

**现象**：Vue 编译器报错 `v-model cannot be used on a prop, because local prop bindings are not writable`。

**根因**：`WeeklyStatsModal.vue` 的 `<a-modal v-model:open="open">` 中 `open` 是 prop。

**解法**：改为 `:open="open" @update:open="$emit('update:open', $event)"`。

---

### 值得记住的决策

- **JWT 双通道兼容旧用户**：httpOnly Cookie 为主，Authorization header 回退。登录同时返回 token JSON 和 Set-Cookie。前端路由守卫回退检查 `localStorage.getItem("token")`。首次 `/me` 成功后自动清除旧 token → 理由：不能强制所有已登录用户重新登录。

- **响应格式统一选 response.js 而非新发明**：response.js 已存在但零使用，其输出形状和所有路由的 `res.status().json()` 完全一致。直接复用，不改数据形状 → 理由：零测试回归风险。

- **只合并真正重复的代码，不强行统一相似但不同的逻辑**：CSV 导入（列映射不同）、客户 autocomplete（搜索策略不同）、Kanban（列数/拖拽字段不同）、导出（字段集不同）均不合并 → 理由：之前经验教训 "审计修复位置可能是错的" 的延续——相似不等于重复，强行统一引入 bug。

- **Dashboard 去冗余 4000 条请求选 summary 接口而非缓存**：改前端数据源而非加缓存层。summary 已有全模块计数，只补了 deployment 3 个状态字段 → 理由：从源头消除冗余比用缓存遮丑更彻底。

- **Cache-Control 头替代 node-cache**：stats 缓存不引入额外的内存缓存库，直接在 response 上设 `Cache-Control: public, max-age=15` → 理由：更简单，不需要依赖，浏览器自动处理。

- **P1 TypeScript 用 emitDeclarationOnly 渐进式**：不改任何 .js 文件，只新增 .d.ts 类型声明文件，tsc 仅检查类型不编译代码 → 理由：零风险，TypeScript 和 JavaScript 可共存。

- **DOCX 不嵌入字体文件**：GB/T 9704 指定 SimHei/KaiTi/FangSong，服务端只写字体名，渲染由客户端 Word 完成 → 理由：Linux 服务器不存在这些字体，且 DOCX 只存引用不存二进制。

---

### 值得记住的模式

- **Express CRUD 路由模板**：`GET /` (paginate) → `POST /` (create) → `PUT /:id` (update) → `PUT /:id/delete` (soft delete) → `POST /batch` (batch)。每个路由复制改 Model 名即可。参考：`server/src/routes/{customers,deployments,materials}.js`。

- **Vue 双视图模式**：action-bar（按钮/搜索/radio-group）→ 看板（draggable 列）→ 列表（a-table + rowSelection）→ 弹窗（a-modal 创建）→ 抽屉（a-drawer 详情 + 台账 Timeline）。参考：`client/src/views/Requirements.vue`。

- **批量操作 UI 模式**：`a-table` 加 `:row-selection` → 选中时显示 `.batch-bar`（黄色底 + 已选N项 + 批量删除 + a-select 改状态 + 取消）→ 操作后调 `fetchXxx()` 刷新。参考：`client/src/views/Requirements.vue`。

- **月报模式**：后端 `GET /api/module/monthly-report?year=&month=` 遍历 records 过滤日期 → 前端 `a-modal` 内 a-table + 上月/下月按钮。参考：`server/src/routes/customers.js` + `client/src/views/Customers.vue`。

- **权限三层模式**：`hidden(-1) < view(0) < edit(1)` → server 中间件 `requirePermission(module, level)` → client 路由 `routePermMap` → client 侧边栏 `menuItems` computed。参考：`server/src/middleware/auth.js` + `client/src/router/index.js` + `client/src/components/AppLayout.vue`。

- **全局搜索模式**：后端 `GET /api/search?q=` → 遍历 7 个 Model 并行 `$regex` → 前端 GlobalSearch 组件胶囊框 + 300ms 防抖 + 下拉分组。参考：`server/src/routes/search.js` + `client/src/components/GlobalSearch.vue`。

- **Service 层提取模式**：路由文件只做参数提取 + 调 service + 返回响应（<80 行）→ service 包含纯业务逻辑。参考：`server/src/services/{knowledgeService,llmService}.js`。

- **组件拆分模式**：模板段 + 对应脚本段 + scoped 样式一起切。Props 传数据下来，Emits 传事件上去。父保留数据获取和编排。参考：`client/src/components/{admin,dashboard,requirements}/`。

- **共享模块修改前 grep 所有调用方**：改 `client.js`（全局默认头）、`paginate.js`（分页格式）、`response.js`（响应包装）前，必须逐个确认每个调用方是否有特殊需求。参考：本文档 踩坑 #1。

- **每 5 个路由改完 → 跑 test-full.js**：批量响应格式替换时分批验证，每批跑 140 项全量测试确认无回归。参考：阶段二 2.4 统一响应格式的验证策略。

- **test-full.js 140 项全量集成测试**：裸 `http` 模块 + `check/chkField` 断言，覆盖全部 8 模块 CRUD 全字段 + 权限 + 回收站 + 统计 + 周报。参考：`test-full.js`。

- **httpOnly Cookie 迁移三步走**：双通道认证 → 登录返回双格式 → 前端 `/me` 成功后自动迁移旧 token。参考：阶段一 1.4。
