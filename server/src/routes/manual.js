const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const { auth, logAction } = require("../middleware/auth");
const ManualSection = require("../models/ManualSection");
const User = require("../models/User");
const logger = require("../logger");
const response = require("../utils/response");
const router = express.Router();

// ── 权限辅助：文档类型与权限键一一对应 ──────────────────────────────
//   type=knowledge → permissions.knowledge
//   type=manual    → permissions.manual
const PERM_LEVELS = { hidden: -1, view: 0, edit: 1 };
const MANUAL_TYPES = ["manual", "knowledge"];
const TYPE_PERM_KEY = { manual: "manual", knowledge: "knowledge" };

async function getUserPermissions(userId) {
  // 不使用 .lean()：让 Mongoose 套用 schema 默认值，
  // 避免历史用户缺少 knowledge / manual 键时被误判为无权限。
  const user = await User.findById(userId).select("permissions");
  return user?.permissions ? user.permissions.toObject() : null;
}

function atLeast(permissions, key, level) {
  const value = permissions?.[key];
  if (!value) return false; // 缺失即视为无权限（失败关闭）
  return (PERM_LEVELS[value] ?? -1) >= PERM_LEVELS[level];
}

// 读取：对应类型需要该权限 >= view
async function canViewType(userId, sectionType) {
  const permKey = TYPE_PERM_KEY[sectionType] || "manual";
  return atLeast(await getUserPermissions(userId), permKey, "view");
}

// 写入：admin >= edit 可编辑全部；对应类型权限 >= edit 只能编辑该类型
async function canEditType(userId, sectionType) {
  const permissions = await getUserPermissions(userId);
  if (!permissions) return false;
  if (atLeast(permissions, "admin", "edit")) return true;
  const permKey = TYPE_PERM_KEY[sectionType] || "manual";
  return atLeast(permissions, permKey, "edit");
}

// 归一化 type 参数：只接受 manual / knowledge，其他（含数组、对象等注入形态）一律 400
function resolveManualType(req, res, next) {
  const raw = req.query.type === undefined ? "manual" : req.query.type;
  if (typeof raw !== "string" || !MANUAL_TYPES.includes(raw)) {
    return response.fail(res, "非法的 type 参数", 400);
  }
  req.manualType = raw;
  next();
}

// Ensure uploads dir exists (best-effort)
const manualUploadsDir = path.join(__dirname, "../../public/uploads/manual");
try {
  if (!fs.existsSync(manualUploadsDir))
    fs.mkdirSync(manualUploadsDir, { recursive: true });
} catch (_) {}

// 图片上传：仅允许图片类型，文件名随机化，避免同源脚本/可枚举 URL
const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);
const MIME_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: manualUploadsDir,
  filename: (req, file, cb) => {
    const ext = MIME_EXT[file.mimetype] || "";
    cb(null, crypto.randomUUID() + ext);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      return cb(new Error("仅支持 png/jpeg/gif/webp 图片"));
    }
    cb(null, true);
  },
});

// GET /api/manual — list sections, optional ?type=manual|knowledge
router.get("/", auth, resolveManualType, async (req, res) => {
  try {
    if (!(await canViewType(req.userId, req.manualType))) {
      return response.fail(res, "权限不足", 403);
    }
    // 只返回未删除的章节（软删除的进回收站）
    const filter = { type: req.manualType, deleted: { $ne: true } };
    const sections = await ManualSection.find(filter)
      .sort({ category: 1, order: 1 })
      .lean();
    const grouped = {};
    sections.forEach((s) => {
      if (!grouped[s.category]) grouped[s.category] = [];
      grouped[s.category].push(s);
    });
    response.success(res, { sections, grouped });
  } catch (err) {
    logger.error("Manual list error", { error: err.message });
    response.fail(res, "获取手册失败");
  }
});

// POST /api/manual — create section（admin.edit 或 knowledge.edit）
router.post("/", auth, async (req, res) => {
  try {
    const { title, content, category, order, type } = req.body;
    if (!title) return response.fail(res, "标题不能为空", 400);
    if (type !== undefined && !MANUAL_TYPES.includes(type)) {
      return response.fail(res, "非法的 type 参数", 400);
    }
    const sectionType = type === "knowledge" ? "knowledge" : "manual";
    if (!(await canEditType(req.userId, sectionType))) {
      return response.fail(res, "权限不足", 403);
    }
    const section = new ManualSection({
      title,
      content: content || "",
      category: category || "通用",
      order: order || 0,
      type: sectionType,
    });
    await section.save();
    await logAction(
      req.userId,
      "manual",
      "create",
      `创建章节: ${title}`,
      req.ip,
    );
    response.created(res, section);
  } catch (err) {
    logger.error("Manual create error", { error: err.message });
    response.fail(res, "创建失败");
  }
});

// PUT /api/manual/:id — update section（按文档 type 鉴权）
router.put(
  "/:id",
  auth,
  async (req, res) => {
    try {
      const section = await ManualSection.findById(req.params.id);
      if (!section || section.deleted)
        return response.fail(res, "章节不存在", 404);
      if (!(await canEditType(req.userId, section.type))) {
        return response.fail(res, "权限不足", 403);
      }
      const { title, content, category, order } = req.body;
      if (title !== undefined) section.title = title;
      if (content !== undefined) section.content = content;
      if (category !== undefined) section.category = category;
      if (order !== undefined) section.order = order;
      await section.save();
      await logAction(
        req.userId,
        "manual",
        "update",
        `更新章节: ${section.title}`,
        req.ip,
      );
      response.success(res, section);
    } catch (err) {
      logger.error("Manual update error", { error: err.message });
      response.fail(res, "更新失败");
    }
  },
);

// DELETE /api/manual/:id — delete section（先鉴权再删除）
router.delete(
  "/:id",
  auth,
  async (req, res) => {
    try {
      const section = await ManualSection.findById(req.params.id);
      if (!section || section.deleted)
        return response.fail(res, "章节不存在", 404);
      if (!(await canEditType(req.userId, section.type))) {
        return response.fail(res, "权限不足", 403);
      }
      // 软删除：进入回收站，可由管理员恢复
      section.deleted = true;
      await section.save();
      await logAction(
        req.userId,
        "manual",
        "delete",
        `删除章节: ${section.title}`,
        req.ip,
      );
      response.success(res, { message: "已删除" });
    } catch (err) {
      logger.error("Manual delete error", { error: err.message });
      response.fail(res, "删除失败");
    }
  },
);

// 上传：先鉴权再落盘，避免无权限用户写文件
// 知识库/部署手册共用上传接口，任一编辑权限即可
async function requireAnyEditor(req, res, next) {
  try {
    const permissions = await getUserPermissions(req.userId);
    const allowed =
      atLeast(permissions, "admin", "edit") ||
      atLeast(permissions, "manual", "edit") ||
      atLeast(permissions, "knowledge", "edit");
    if (!allowed) return response.fail(res, "权限不足", 403);
    next();
  } catch (err) {
    logger.error("Upload permission check failed", { error: err.message });
    response.fail(res, "权限校验失败", 500);
  }
}

// POST /api/manual/upload — upload image（admin.edit 或 knowledge.edit）
router.post(
  "/upload",
  auth,
  requireAnyEditor,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) {
        // multer 的错误信息是英文，转成可读的中文提示
        let msg = err.message || "上传失败";
        if (err.code === "LIMIT_FILE_SIZE") {
          msg = "图片超过 5MB，请压缩后再上传";
        }
        logger.warn("Upload rejected", { error: err.message, code: err.code });
        return response.fail(res, msg, 400);
      }
      next();
    });
  },
  (req, res) => {
    if (!req.file) return response.fail(res, "请选择文件", 400);
    response.success(res, { url: "/uploads/manual/" + req.file.filename });
  },
);

module.exports = router;
