const express = require("express");
const jwt = require("jsonwebtoken");
const { auth, logAction } = require("../middleware/auth");
const User = require("../models/User");
const config = require("../config");
const logger = require("../logger");

const router = express.Router();

// ============================================================
// Brute-force protection — 3 layers
// ============================================================

// Layer 1: IP-based rate limiting with progressive delay
const ipTracker = new Map();
const IP_WINDOW_MS = 60 * 1000; // 1 minute window
const IP_MAX_ATTEMPTS = 8; // max 8 attempts per window per IP (> lock threshold)
const PROGRESSIVE_DELAY_MS = [0, 500, 1000, 2000, 4000, 8000]; // increasing delay

setInterval(
  () => {
    const cutoff = Date.now() - IP_WINDOW_MS;
    for (const [ip, data] of ipTracker) {
      if (data.lastAttempt < cutoff) ipTracker.delete(ip);
    }
  },
  10 * 60 * 1000,
);

function getIpTracker(ip) {
  if (!ipTracker.has(ip)) {
    ipTracker.set(ip, { attempts: [], consecutiveFails: 0, lastAttempt: 0 });
  }
  return ipTracker.get(ip);
}

// Layer 2: Account-level lockout
const ACCOUNT_LOCK_THRESHOLD = 5;
const ACCOUNT_LOCK_MINUTES = 15;

// Generate a real bcrypt hash on startup for timing consistency
const bcrypt = require("bcryptjs");
const response = require("../utils/response");
let DUMMY_HASH;
(function initDummyHash() {
  DUMMY_HASH = bcrypt.hashSync("__dummy_timing_hash__", 10);
})();

// Validate password strength
function validatePasswordStrength(password) {
  if (!password || password.length < config.passwordMinLength) {
    return `密码长度不能少于${config.passwordMinLength}位`;
  }
  if (!/[A-Z]/.test(password) && !/[a-z]/.test(password)) {
    return "密码需包含字母";
  }
  if (!/[0-9]/.test(password)) {
    return "密码需包含数字";
  }
  return null;
}

// ============================================================
// POST /api/auth/login
// ============================================================
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return response.fail(res, "请输入用户名和密码", 400);
    }

    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();

    // Step 1: Find user (always query — no timing difference between exist/not)
    const user = await User.findOne({ username });
    if (!user) {
      // Dummy bcrypt for timing consistency + progressive delay
      await bcrypt.compare(password, DUMMY_HASH).catch(() => {});
      const tracker = getIpTracker(ip);
      const delay =
        PROGRESSIVE_DELAY_MS[
          Math.min(tracker.consecutiveFails, PROGRESSIVE_DELAY_MS.length - 1)
        ];
      tracker.consecutiveFails++;
      await new Promise((r) => setTimeout(r, delay));
      logger.warn("Login attempt for non-existent user", { username, ip });
      return response.fail(res, "用户名或密码错误", 401);
    }

    // Step 2: Account lock check (per-account, highest priority)
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      const remainingMin = Math.ceil(
        (new Date(user.lockedUntil) - new Date()) / 60000,
      );
      logger.warn("Locked account login attempt", { username, ip });
      // Dummy bcrypt for timing + artificial delay
      await bcrypt.compare(password, DUMMY_HASH).catch(() => {});
      await new Promise((r) => setTimeout(r, 1000));
      return res
        .status(423)
        .json({ message: `账号已被临时锁定，请${remainingMin}分钟后再试` });
    }

    // Step 3: IP rate limit
    const tracker = getIpTracker(ip);
    const recentAttempts = tracker.attempts.filter(
      (t) => now - t < IP_WINDOW_MS,
    );
    tracker.attempts = recentAttempts;
    tracker.lastAttempt = now;

    if (recentAttempts.length >= IP_MAX_ATTEMPTS) {
      logger.warn("Rate limit exceeded", {
        ip,
        attempts: recentAttempts.length,
      });
      return res
        .status(429)
        .json({ message: "登录尝试过于频繁，请1分钟后再试" });
    }

    // Step 4: Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      tracker.attempts.push(now);
      user.failedLogins = (user.failedLogins || 0) + 1;

      // Lock account if threshold reached
      if (user.failedLogins >= ACCOUNT_LOCK_THRESHOLD) {
        user.lockedUntil = new Date(
          Date.now() + ACCOUNT_LOCK_MINUTES * 60 * 1000,
        );
        user.failedLogins = 0;
        await user.save();
        logger.warn("Account locked", {
          username,
          ip,
          threshold: ACCOUNT_LOCK_THRESHOLD,
        });
        tracker.consecutiveFails++;
        const delay =
          PROGRESSIVE_DELAY_MS[
            Math.min(tracker.consecutiveFails, PROGRESSIVE_DELAY_MS.length - 1)
          ];
        await new Promise((r) => setTimeout(r, delay));
        return res.status(423).json({
          message: `密码错误次数过多，账号已锁定${ACCOUNT_LOCK_MINUTES}分钟`,
        });
      }

      await user.save();
      tracker.consecutiveFails++;
      const delay =
        PROGRESSIVE_DELAY_MS[
          Math.min(tracker.consecutiveFails, PROGRESSIVE_DELAY_MS.length - 1)
        ];
      await new Promise((r) => setTimeout(r, delay));
      logger.warn("Failed login", {
        username,
        ip,
        failedLogins: user.failedLogins,
      });
      return response.fail(res, "用户名或密码错误", 401);
    }

    // Step 5: Check disabled
    if (user.status === "disabled") {
      return response.fail(res, "账号已被禁用", 403);
    }

    // Login success — reset everything
    user.lastLoginAt = new Date();
    user.failedLogins = 0;
    user.lockedUntil = undefined;

    // Password expiry check
    const passwordAge = user.passwordChangedAt
      ? Math.floor(
          (Date.now() - new Date(user.passwordChangedAt).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : 0;
    const pwdWarning =
      passwordAge > 90 ? `密码已使用${passwordAge}天，建议修改` : undefined;
    const pwdExpired = passwordAge > 180;

    await user.save();
    tracker.consecutiveFails = 0;
    tracker.attempts.push(now);
    await logAction(user._id, "auth", "login", "用户登录", ip);

    const token = jwt.sign(
      { id: user._id, name: user.name },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn },
    );

    // Set httpOnly cookie (primary) — XSS cannot steal this
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matches JWT expiry
      path: "/",
    });

    // Also return token in JSON body for backward compatibility
    // (clients that haven't migrated to cookie auth yet)
    response.success(res, {
      token,
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        branch: user.branch,
        permissions: user.permissions,
      },
      pwdWarning,
      pwdExpired,
    });
  } catch (err) {
    logger.error("Login error", { error: err.message });
    response.fail(res, "登录失败");
  }
});

// ============================================================
// GET /api/auth/me
// ============================================================
router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "-password -failedLogins -lockedUntil",
    );
    if (!user) return response.fail(res, "用户不存在", 404);
    if (user.status === "disabled")
      return response.fail(res, "账号已被禁用", 403);
    response.success(res, {
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        branch: user.branch,
        permissions: user.permissions,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    logger.error("Get me error", { error: err.message });
    response.fail(res, "获取用户信息失败");
  }
});

// ============================================================
// POST /api/auth/change-password
// ============================================================
router.post("/change-password", auth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return response.fail(res, "请输入旧密码和新密码", 400);
    }
    const pwError = validatePasswordStrength(newPassword);
    if (pwError) return res.status(400).json({ message: pwError });

    const user = await User.findById(req.userId);
    if (!user) return response.fail(res, "用户不存在", 404);

    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch) return response.fail(res, "旧密码不正确", 401);

    // Check password history (prevent reuse of last 3)
    if (user.passwordHistory && user.passwordHistory.length > 0) {
      for (const oldHash of user.passwordHistory.slice(-3)) {
        const reused = await bcrypt.compare(newPassword, oldHash);
        if (reused)
          return res
            .status(400)
            .json({ message: "新密码不能与最近3次密码相同" });
      }
    }

    // Save old password to history before updating
    if (!user.passwordHistory) user.passwordHistory = [];
    user.passwordHistory.push(user.password);
    if (user.passwordHistory.length > 5)
      user.passwordHistory = user.passwordHistory.slice(-5);
    user.passwordChangedAt = new Date();

    user.password = newPassword;
    await user.save();
    await logAction(req.userId, "auth", "change-password", "修改密码", req.ip);
    response.success(res, { message: "密码修改成功" });
  } catch (err) {
    logger.error("Change password error", { error: err.message });
    response.fail(res, "修改密码失败");
  }
});

// ============================================================
// POST /api/auth/logout
// ============================================================
router.post("/logout", auth, async (req, res) => {
  try {
    await logAction(req.userId, "auth", "logout", "用户登出", req.ip);
    res.clearCookie("token", { path: "/" });
    response.success(res, { message: "已登出" });
  } catch (err) {
    logger.error("Logout error", { error: err.message });
    response.fail(res, "登出失败");
  }
});

module.exports = router;
