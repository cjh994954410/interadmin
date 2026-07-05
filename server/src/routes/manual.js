const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const ManualSection = require("../models/ManualSection");
const logger = require("../logger");
const response = require("../utils/response");
const router = express.Router();

// Ensure uploads dir exists (best-effort)
const manualUploadsDir = path.join(__dirname, "../../public/uploads/manual");
try {
  if (!fs.existsSync(manualUploadsDir))
    fs.mkdirSync(manualUploadsDir, { recursive: true });
} catch (_) {}

// Image upload
const storage = multer.diskStorage({
  destination: manualUploadsDir,
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/manual — list sections, optional ?type=manual|knowledge
router.get("/", auth, async (req, res) => {
  try {
    const filter = { type: req.query.type || "manual" };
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

// POST /api/manual — create section (edit permission)
router.post("/", auth, requirePermission("admin", "edit"), async (req, res) => {
  try {
    const { title, content, category, order, type } = req.body;
    if (!title) return response.fail(res, "标题不能为空", 400);
    const section = new ManualSection({
      title,
      content: content || "",
      category: category || "通用",
      order: order || 0,
      type: type || "manual",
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

// PUT /api/manual/:id — update section
router.put(
  "/:id",
  auth,
  requirePermission("admin", "edit"),
  async (req, res) => {
    try {
      const section = await ManualSection.findById(req.params.id);
      if (!section) return response.fail(res, "章节不存在", 404);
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

// DELETE /api/manual/:id — delete section
router.delete(
  "/:id",
  auth,
  requirePermission("admin", "edit"),
  async (req, res) => {
    try {
      const section = await ManualSection.findByIdAndDelete(req.params.id);
      if (!section) return response.fail(res, "章节不存在", 404);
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

// POST /api/manual/upload — upload image
router.post(
  "/upload",
  auth,
  requirePermission("admin", "edit"),
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) return response.fail(res, "请选择文件", 400);
      const url = "/uploads/manual/" + req.file.filename;
      response.success(res, { url });
    } catch (err) {
      response.fail(res, "上传失败");
    }
  },
);

module.exports = router;
