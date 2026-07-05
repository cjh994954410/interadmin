function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const AuditLog = require("../models/AuditLog");
const logger = require("../logger");
const response = require("../utils/response");

const router = express.Router();

// GET /api/logs - list audit logs with pagination
router.get("/", auth, requirePermission("admin", "view"), async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      module,
      startDate,
      endDate,
      userId,
      userName,
    } = req.query;

    const filter = {};
    if (module) filter.module = module;
    if (userId) filter.userId = userId;
    if (userName)
      filter.userName = { $regex: escapeRegex(userName), $options: "i" };
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort("-createdAt")
        .skip(skip)
        .limit(limitNum)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    response.success(res, {
      data: logs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    logger.error("List logs error", { error: err.message });
    response.fail(res, "获取日志列表失败");
  }
});

// GET /api/logs/export - export logs as JSON file download
router.get(
  "/export",
  auth,
  requirePermission("admin", "view"),
  async (req, res) => {
    try {
      const { module, startDate, endDate, userId, userName } = req.query;

      const filter = {};
      if (module) filter.module = module;
      if (userId) filter.userId = userId;
      if (userName)
        filter.userName = { $regex: escapeRegex(userName), $options: "i" };
      if (startDate || endDate) {
        filter.createdAt = {};
        if (startDate) filter.createdAt.$gte = new Date(startDate);
        if (endDate) filter.createdAt.$lte = new Date(endDate);
      }

      const logs = await AuditLog.find(filter).sort("-createdAt");

      await logAction(
        req.userId,
        "logs",
        "export",
        `导出审计日志，数量: ${logs.length}`,
        req.ip,
      );

      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=audit-logs-export.json",
      );
      response.success(res, {
        exportTime: new Date().toISOString(),
        count: logs.length,
        data: logs,
      });
    } catch (err) {
      logger.error("Export logs error", { error: err.message });
      response.fail(res, "导出日志失败");
    }
  },
);

module.exports = router;
