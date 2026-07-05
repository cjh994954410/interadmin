const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const config = require("../config");
const logger = require("../logger");

// JWT 认证中间件 — 优先从 httpOnly cookie 读取，兼容 Authorization header
function auth(req, res, next) {
  const token =
    req.cookies?.token || req.header("Authorization")?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ message: "未登录" });
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    req.userId = decoded.id;
    req.userName = decoded.name || "";
    next();
  } catch (err) {
    res.status(401).json({ message: "登录已过期" });
  }
}

// 权限中间件：检查用户对某模块的权限级别
function requirePermission(module, level = "view") {
  const levels = { hidden: -1, view: 0, edit: 1 };
  return async (req, res, next) => {
    try {
      const user = await User.findById(req.userId);
      if (!user) return res.status(401).json({ message: "用户不存在" });
      const perm = user.permissions?.[module] || "view";
      if (levels[perm] >= levels[level]) {
        req.userPermissions = user.permissions;
        return next();
      }
      res.status(403).json({ message: "权限不足" });
    } catch (err) {
      logger.error("Permission check failed", {
        error: err.message,
        userId: req.userId,
        module,
      });
      res.status(500).json({ message: "权限校验失败" });
    }
  };
}

// 操作日志记录
async function logAction(userId, module, action, detail, ip) {
  try {
    const user = await User.findById(userId);
    await AuditLog.create({
      userId,
      userName: user?.name || "未知",
      module,
      action,
      detail,
      ip,
    });
  } catch (e) {
    logger.warn("Audit log write failed", { error: e.message, module, action });
  }
}

module.exports = { auth, requirePermission, logAction };
