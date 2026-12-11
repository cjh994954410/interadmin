const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const User = require("../models/User");
const config = require("../config");
const logger = require("../logger");
const response = require("../utils/response");

const router = express.Router();

// ── 权限写入校验 ─────────────────────────────────────────────
// 权限键白名单以 User schema 为唯一来源，避免拼错键被静默丢弃（如历史 partners/banks 问题）
const PERM_KEYS = Object.keys(User.schema.obj.permissions);
const {
  validatePermissions,
  wouldRemoveLastAdmin,
} = require("../utils/userPermissions");

async function checkNotLastAdmin(user, nextAdminValue) {
  if (user?.permissions?.admin !== "edit") return false;
  if (nextAdminValue === undefined || nextAdminValue === "edit") return false;
  const otherAdminCount = await User.countDocuments({
    _id: { $ne: user._id },
    "permissions.admin": "edit",
  });
  return wouldRemoveLastAdmin(user, nextAdminValue, otherAdminCount);
}


// GET /api/users - list all users (admin only)
router.get("/", auth, requirePermission("admin", "view"), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 100, 200);
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find({})
        .select("-password -failedLogins -lockedUntil")
        .sort("-createdAt")
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments({}),
    ]);
    response.success(res, { data: users, pagination: { page, limit, total } });
  } catch (err) {
    logger.error("List users error", { error: err.message });
    response.fail(res, "获取用户列表失败");
  }
});

// POST /api/users - create user (admin only)
router.post("/", auth, requirePermission("admin", "edit"), async (req, res) => {
  try {
    const { name, username, branch, permissions } = req.body;
    if (!name || !username || !branch) {
      return response.fail(res, "姓名、用户名和分行不能为空", 400);
    }

    if (permissions !== undefined) {
      const permError = validatePermissions(permissions, PERM_KEYS);
      if (permError) return response.fail(res, permError, 400);
    }

    const existing = await User.findOne({ username });
    if (existing) {
      return response.fail(res, "用户名已存在", 400);
    }

    const user = new User({
      name,
      username,
      branch,
      password: config.defaultPassword,
      permissions: permissions || {},
      createdBy: req.userId,
    });

    await user.save();

    await logAction(
      req.userId,
      "users",
      "create",
      `创建用户: ${user.username}`,
      req.ip,
    );

    const result = user.toObject();
    delete result.password;
    response.created(res, result);
  } catch (err) {
    logger.error("Create user error", { error: err.message });
    response.fail(res, "创建用户失败");
  }
});

// PUT /api/users/:id - update user (admin only)
router.put(
  "/:id",
  auth,
  requirePermission("admin", "edit"),
  async (req, res) => {
    try {
      const { name, branch, permissions, status, password } = req.body;
      const user = await User.findById(req.params.id);
      if (!user) {
        return response.fail(res, "用户不存在", 404);
      }

      if (name !== undefined) user.name = name;
      if (branch !== undefined) user.branch = branch;

      // 权限采用「按提交的键合并」语义，未提交的键保持不变
      const permChanges = [];
      if (permissions !== undefined) {
        const permError = validatePermissions(permissions, PERM_KEYS);
        if (permError) return response.fail(res, permError, 400);
        if (await checkNotLastAdmin(user, permissions.admin)) {
          return response.fail(res, "不能移除最后一个拥有系统管理编辑权限的账号", 400);
        }
        if (!user.permissions) user.permissions = {};
        for (const [key, value] of Object.entries(permissions)) {
          const before = user.permissions[key];
          if (before !== value) permChanges.push(`${key}: ${before}→${value}`);
          user.permissions[key] = value;
        }
      }

      if (status !== undefined) user.status = status;
      if (password !== undefined) user.password = password;

      await user.save();

      await logAction(
        req.userId,
        "users",
        "update",
        `更新用户: ${user.username}` +
          (permChanges.length ? ` | 权限变更 ${permChanges.join(", ")}` : ""),
        req.ip,
      );

      const result = user.toObject();
      delete result.password;
      response.success(res, result);
    } catch (err) {
      logger.error("Update user error", { error: err.message });
      response.fail(res, "更新用户失败");
    }
  },
);

// PUT /api/users/:id/disable - disable user (admin only)
router.put(
  "/:id/disable",
  auth,
  requirePermission("admin", "edit"),
  async (req, res) => {
    try {
      const user = await User.findByIdAndUpdate(
        req.params.id,
        { status: "disabled" },
        { new: true },
      ).select("-password");
      if (!user) {
        return response.fail(res, "用户不存在", 404);
      }

      await logAction(
        req.userId,
        "users",
        "disable",
        `禁用用户: ${user.username}`,
        req.ip,
      );

      response.success(res, user);
    } catch (err) {
      logger.error("Disable user error", { error: err.message });
      response.fail(res, "禁用用户失败");
    }
  },
);

// PUT /api/users/:id/enable - enable user (admin only)
router.put(
  "/:id/enable",
  auth,
  requirePermission("admin", "edit"),
  async (req, res) => {
    try {
      const user = await User.findByIdAndUpdate(
        req.params.id,
        { status: "active" },
        { new: true },
      ).select("-password");
      if (!user) {
        return response.fail(res, "用户不存在", 404);
      }

      await logAction(
        req.userId,
        "users",
        "enable",
        `启用用户: ${user.username}`,
        req.ip,
      );

      response.success(res, user);
    } catch (err) {
      logger.error("Enable user error", { error: err.message });
      response.fail(res, "启用用户失败");
    }
  },
);

module.exports = router;
