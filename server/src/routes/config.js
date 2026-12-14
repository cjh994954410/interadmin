const express = require("express");
const fs = require("fs");
const path = require("path");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const SystemConfig = require("../models/SystemConfig");
const {
  getAiConfig,
  saveAiConfig,
  maskApiKey,
} = require("../services/aiConfigService");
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

// GET /api/config/ai — 读取 AI 助手配置（密钥不返回明文，只返回是否已配置）
router.get("/ai", auth, async (req, res) => {
  try {
    const cfg = await getAiConfig();
    response.success(res, {
      mode: cfg.mode,
      apiUrl: cfg.apiUrl,
      model: cfg.model,
      apiKeySet: !!cfg.apiKey,
      // 半掩码展示：仅暴露前后少量字符，不回传明文
      apiKeyMasked: maskApiKey(cfg.apiKey),
      webSearch: cfg.webSearch,
    });
  } catch (err) {
    logger.error("获取 AI 配置失败", { error: err.message });
    response.fail(res, "获取 AI 配置失败");
  }
});

// PUT /api/config/ai — 保存 AI 助手配置（admin only）
router.put("/ai", auth, requirePermission("admin", "edit"), async (req, res) => {
  try {
    const updated = await saveAiConfig(req.body || {});
    await logAction(req.userId, "config", "update", `更新 AI 助手配置: ${updated.join(", ") || "无变更"}`, req.ip);
    response.success(res, { message: "AI 配置已保存" });
  } catch (err) {
    logger.error("更新 AI 配置失败", { error: err.message });
    response.fail(res, "更新 AI 配置失败");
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

// POST /api/config/ai/test — 用当前配置真实调用一次模型（admin only）
router.post(
  "/ai/test",
  auth,
  requirePermission("admin", "edit"),
  async (req, res) => {
    const { callLLM } = require("../services/llmService");
    try {
      const cfg = await getAiConfig();
      if (!cfg.apiKey) {
        return response.success(res, {
          ok: false,
          message: "尚未配置 API 密钥",
        });
      }
      const started = Date.now();
      const data = await callLLM(
        [{ role: "user", content: "只回复两个字：正常" }],
        {
          apiKey: cfg.apiKey,
          url: cfg.apiUrl,
          model: cfg.model,
          maxTokens: 16,
          temperature: 0,
          timeout: 20000,
        },
      );
      const reply = String(
        data?.choices?.[0]?.message?.content || "",
      ).trim();
      return response.success(res, {
        ok: true,
        latencyMs: Date.now() - started,
        model: cfg.model,
        reply: reply.slice(0, 50),
      });
    } catch (err) {
      const message = String(err.message || "调用失败")
        .replace(/sk-[A-Za-z0-9_-]{6,}/g, "sk-****")
        .slice(0, 300);
      logger.warn("AI 配置测试失败", { message });
      return response.success(res, { ok: false, message });
    }
  },
);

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
