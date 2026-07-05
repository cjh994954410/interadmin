# API 文档

## 通用说明

- 基础路径: `/api`
- 认证: `Authorization: Bearer <token>` (除 `/api/auth/login`)
- 分页: `?page=1&limit=20`，默认 20，最大 1000
- 响应格式: `{ data: [...], pagination: { page, limit, total, totalPages } }`
- 权限: 每个路由有 `auth` 和 `requirePermission(module, level)` 中间件

## 认证 Auth

| 方法 | 路径                 | 说明                                         |
| ---- | -------------------- | -------------------------------------------- |
| POST | `/api/auth/login`    | `{ username, password }` → `{ token, user }` |
| GET  | `/api/auth/me`       | 当前用户信息                                 |
| PUT  | `/api/auth/password` | `{ oldPassword, newPassword }`               |

## 需求 Requirements

| 方法   | 路径                                      | 说明                                                                   |
| ------ | ----------------------------------------- | ---------------------------------------------------------------------- |
| GET    | `/api/requirements?page=&limit=`          | 列表 (支持 `status` 精确过滤, `search` 模糊搜索)                       |
| POST   | `/api/requirements`                       | 创建 `{ title, system, customer, priority, submitter, follower, ... }` |
| PUT    | `/api/requirements/:id`                   | 更新                                                                   |
| PUT    | `/api/requirements/:id/delete`            | 软删除                                                                 |
| POST   | `/api/requirements/import`                | 批量导入 `{ requirements: [...] }`                                     |
| GET    | `/api/requirements/export?ids=id1,id2`    | 导出 CSV                                                               |
| POST   | `/api/requirements/:id/upload`            | 上传截图 (multipart)                                                   |
| DELETE | `/api/requirements/:id/screenshot/:index` | 删除截图                                                               |

## 客户 Customers

| 方法 | 路径                                 | 说明                                           |
| ---- | ------------------------------------ | ---------------------------------------------- |
| GET  | `/api/customers?page=&limit=`        | 列表                                           |
| POST | `/api/customers`                     | 创建                                           |
| PUT  | `/api/customers/:id`                 | 更新                                           |
| PUT  | `/api/customers/:id/delete`          | 软删除                                         |
| POST | `/api/customers/:id/followup`        | 添加跟进 `{ date, method, summary, nextStep }` |
| POST | `/api/customers/:id/transfer-deploy` | 转为部署（自动创建 Deployment）                |

## 部署 Deployments

| 方法 | 路径                            | 说明                      |
| ---- | ------------------------------- | ------------------------- |
| GET  | `/api/deployments?page=&limit=` | 列表                      |
| POST | `/api/deployments`              | 创建                      |
| PUT  | `/api/deployments/:id`          | 更新                      |
| PUT  | `/api/deployments/:id/delete`   | 软删除                    |
| POST | `/api/deployments/:id/go-live`  | 上线→自动创建 OpsCustomer |

## 存量管理 Ops

| 方法 | 路径                                                    | 说明                            |
| ---- | ------------------------------------------------------- | ------------------------------- |
| GET  | `/api/ops?page=&limit=&status=&branch=&isPaid=&search=` | 列表（支持多维筛选）            |
| POST | `/api/ops`                                              | 创建                            |
| PUT  | `/api/ops/:id`                                          | 更新                            |
| PUT  | `/api/ops/:id/delete`                                   | 软删除                          |
| POST | `/api/ops/:id/ledger`                                   | 添加台账 `{ content, tags }`    |
| POST | `/api/ops/import`                                       | 批量导入 `{ customers: [...] }` |

## 物料 Materials

| 方法 | 路径                          | 说明                                         |
| ---- | ----------------------------- | -------------------------------------------- |
| GET  | `/api/materials?page=&limit=` | 列表                                         |
| POST | `/api/materials`              | 创建                                         |
| PUT  | `/api/materials/:id`          | 更新                                         |
| PUT  | `/api/materials/:id/delete`   | 软删除                                       |
| POST | `/api/materials/:id/borrow`   | 借出 `{ customerName, contactName, reason }` |
| POST | `/api/materials/:id/return`   | 归还                                         |
| POST | `/api/materials/:id/upload`   | 上传附件 (multipart)                         |

## 银行 / ERP / 日程

| 方法                | 路径            | 说明      |
| ------------------- | --------------- | --------- |
| GET/POST/PUT/DELETE | `/api/partners`    | 标准 CRUD |
| GET/POST/PUT/DELETE | `/api/erp`      | 标准 CRUD |
| GET/POST/PUT/DELETE | `/api/calendar` | 标准 CRUD |

## 手册 / 知识库

| 方法            | 路径                                 | 说明          |
| --------------- | ------------------------------------ | ------------- |
| GET             | `/api/manual?type=manual\|knowledge` | 按类型查询    |
| POST/PUT/DELETE | `/api/manual`                        | 需 admin 权限 |
| POST            | `/api/manual/upload`                 | 图片上传      |

## 统计 / 配置 / 字典 / 通知

| 方法    | 路径                           | 说明                 |
| ------- | ------------------------------ | -------------------- |
| GET     | `/api/stats/summary`           | 汇总统计             |
| GET     | `/api/stats/monthly?months=36` | 月度趋势（聚合查询） |
| GET/PUT | `/api/config`                  | 系统配置             |
| GET/PUT | `/api/dict`                    | 数据字典             |
| GET     | `/api/notifications`           | 待处理通知           |

## 日志 / 回收站 / 用户

| 方法     | 路径                               | 说明          |
| -------- | ---------------------------------- | ------------- |
| GET      | `/api/logs?page=&limit=`           | 操作日志      |
| GET      | `/api/recycle/:module`             | 回收站列表    |
| PUT      | `/api/recycle/:module/:id/restore` | 恢复          |
| GET      | `/api/users`                       | 用户列表      |
| POST/PUT | `/api/users`                       | 创建/更新用户 |
