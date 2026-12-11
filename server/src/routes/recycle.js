/**
 * Recycle Bin — list and restore soft-deleted records across all modules.
 */
const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const response = require("../utils/response");
const logger = require("../logger");
const router = express.Router();

const models = {
  requirements: { model: require("../models/Requirement") },
  customers: { model: require("../models/Customer") },
  deployments: { model: require("../models/Deployment") },
  ops: { model: require("../models/OpsCustomer") },
  materials: { model: require("../models/Material") },
  banks: { model: require("../models/Bank") },
  erp: { model: require("../models/ErpIntegration") },
  // 业务知识库与部署手册同表，用 type 区分，只回收对应类型
  knowledge: {
    model: require("../models/ManualSection"),
    filter: { type: "knowledge" },
  },
  manual: {
    model: require("../models/ManualSection"),
    filter: { type: "manual" },
  },
  // 首页统计为聚合看板，没有可回收的业务数据：返回空列表，保证菜单项在回收站可选
  dashboard: { empty: true },
};

// GET /api/recycle/:module — list soft-deleted records
router.get(
  "/:module",
  auth,
  requirePermission("admin", "view"),
  async (req, res) => {
    try {
      const entry = models[req.params.module];
      if (!entry) return response.fail(res, "不支持的模块", 400);
      if (entry.empty) {
        return response.success(res, {
          data: [],
          pagination: { page: 1, limit: 0, total: 0 },
        });
      }
      const { model: Model, filter: extraFilter = {} } = entry;
      const query = { deleted: true, ...extraFilter };
      const page = parseInt(req.query.page) || 1;
      const limit = Math.min(parseInt(req.query.limit) || 50, 200);
      const skip = (page - 1) * limit;
      const [records, total] = await Promise.all([
        Model.find(query)
          .sort("-updatedAt")
          .skip(skip)
          .limit(limit)
          .lean(),
        Model.countDocuments(query),
      ]);
      response.success(res, {
        data: records,
        pagination: { page, limit, total },
      });
    } catch (err) {
      logger.error("回收站操作失败", { error: err.message });
      response.fail(res, "获取回收站失败");
    }
  },
);

// PUT /api/recycle/:module/:id/restore — restore a soft-deleted record
router.put(
  "/:module/:id/restore",
  auth,
  requirePermission("admin", "edit"),
  async (req, res) => {
    try {
      const entry = models[req.params.module];
      if (!entry) return response.fail(res, "不支持的模块", 400);
      if (entry.empty) {
        return response.fail(res, "该模块没有可恢复的数据", 400);
      }
      const Model = entry.model;
      const record = await Model.findByIdAndUpdate(
        req.params.id,
        { deleted: false },
        { new: true },
      );
      if (!record) return response.fail(res, "记录不存在", 404);
      const name =
        record.name ||
        record.customerName ||
        record.title ||
        record.code ||
        record.vendor ||
        req.params.id;
      await logAction(
        req.userId,
        "recycle",
        "restore",
        `恢复${req.params.module}: ${name}`,
        req.ip,
      );
      response.success(res, { message: "已恢复", record });
    } catch (err) {
      logger.error("回收站操作失败", { error: err.message });
      response.fail(res, "恢复失败");
    }
  },
);

module.exports = router;
