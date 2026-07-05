const express = require("express");
const fs = require("fs");
const path = require("path");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const SystemConfig = require("../models/SystemConfig");
const response = require("../utils/response");
const logger = require("../logger");
const router = express.Router();

// GET /api/config/updates — read update history from server/updates.json
router.get("/updates", auth, (_req, res) => {
  try {
    const filePath = path.join(__dirname, "..", "..", "updates.json");
    if (!fs.existsSync(filePath)) return response.success(res, []);
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    response.success(res, data);
  } catch (err) {
    response.fail(res, "读取更新日志失败");
  }
});

const defaults = {
  passwordMinLength: { value: 8, description: "密码最小长度" },
  accountLockThreshold: {
    value: 5,
    description: "账户锁定阈值（连续错误次数）",
  },
  accountLockMinutes: { value: 15, description: "账户锁定时长（分钟）" },
  ipRateLimitMax: { value: 8, description: "IP每分钟最大登录尝试次数" },
  sessionExpireDays: { value: 7, description: "登录有效期（天）" },
  pageSize: { value: 20, description: "默认分页大小" },
  ringOpsMax: { value: 300, description: "上线客户数上限" },
  ring1p1Max: { value: 300, description: "服务对接客户数上限" },
  ringActiveMax: { value: 300, description: "活跃客户数上限" },
  ringErpMax: { value: 300, description: "ERP客户数上限" },
};

// GET /api/config — get all config values
router.get("/", auth, async (req, res) => {
  try {
    const configs = {};
    for (const [key, def] of Object.entries(defaults)) {
      const record = await SystemConfig.findOne({ key });
      configs[key] = record ? record.value : def.value;
    }
    response.success(res, configs);
  } catch (err) {
    logger.error("更新配置失败", { error: err.message });
    response.fail(res, "获取配置失败");
  }
});

// PUT /api/config — update config values (admin only)
router.put("/", auth, requirePermission("admin", "edit"), async (req, res) => {
  try {
    for (const [key, value] of Object.entries(req.body)) {
      if (!defaults[key]) continue; // reject unknown keys
      await SystemConfig.findOneAndUpdate(
        { key },
        { value, description: defaults[key].description },
        { upsert: true },
      );
    }
    await logAction(
      req.userId,
      "config",
      "update",
      `更新系统配置: ${Object.keys(req.body).join(", ")}`,
      req.ip,
    );
    response.success(res, { message: "配置已更新" });
  } catch (err) {
    logger.error("更新配置失败", { error: err.message });
    response.fail(res, "更新配置失败");
  }
});

module.exports = router;
