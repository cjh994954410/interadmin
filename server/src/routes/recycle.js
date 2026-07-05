/**
 * Recycle Bin — list and restore soft-deleted records across all modules.
 */
const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const response = require("../utils/response");
const logger = require("../logger");
const router = express.Router();

const models = {
  requirements: require("../models/Requirement"),
  customers: require("../models/Customer"),
  deployments: require("../models/Deployment"),
  ops: require("../models/OpsCustomer"),
  materials: require("../models/Material"),
  banks: require("../models/Bank"),
  erp: require("../models/ErpIntegration"),
};

// GET /api/recycle/:module — list soft-deleted records
router.get(
  "/:module",
  auth,
  requirePermission("admin", "view"),
  async (req, res) => {
    try {
      const Model = models[req.params.module];
      if (!Model) return response.fail(res, "不支持的模块", 400);
      const page = parseInt(req.query.page) || 1;
      const limit = Math.min(parseInt(req.query.limit) || 50, 200);
      const skip = (page - 1) * limit;
      const [records, total] = await Promise.all([
        Model.find({ deleted: true })
          .sort("-updatedAt")
          .skip(skip)
          .limit(limit)
          .lean(),
        Model.countDocuments({ deleted: true }),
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
      const Model = models[req.params.module];
      if (!Model) return response.fail(res, "不支持的模块", 400);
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
