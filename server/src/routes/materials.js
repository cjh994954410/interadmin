const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const Material = require("../models/Material");
const paginate = require("../utils/paginate");
const { exportCSV } = require("../utils/export");
const logger = require("../logger");
const response = require("../utils/response");
const router = express.Router();

// Ensure uploads dir exists (best-effort)
const materialsUploadsDir = path.join(
  __dirname,
  "..",
  "..",
  "uploads",
  "materials",
);
try {
  if (!fs.existsSync(materialsUploadsDir))
    fs.mkdirSync(materialsUploadsDir, { recursive: true });
} catch (e) {
  logger.warn("Failed to create materials uploads dir", {
    dir: materialsUploadsDir,
    error: e.message,
  });
}

const storage = multer.diskStorage({
  destination: materialsUploadsDir,
  filename: (req, file, cb) => {
    cb(
      null,
      Date.now() +
        "-" +
        Math.round(Math.random() * 1e9) +
        path.extname(file.originalname),
    );
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

router.get(
  "/",
  auth,
  requirePermission("materials", "view"),
  async (req, res) => {
    try {
      const result = await paginate(Material, req.query, {
        exactFilters: ["status", "type"],
        searchFields: ["code", "name", "description", "accountInfo"],
      });
      response.success(res, result);
    } catch (err) {
      logger.error("List materials error", { error: err.message });
      response.fail(res, "获取物资列表失败");
    }
  },
);

router.get(
  "/export",
  auth,
  requirePermission("materials", "view"),
  async (req, res) => {
    try {
      const data = await Material.find({ deleted: false })
        .sort("-createdAt")
        .lean();
      await logAction(
        req.userId,
        "materials",
        "export",
        `导出物料，${data.length}条`,
        req.ip,
      );
      exportCSV(
        res,
        `物料列表_${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { key: "code", label: "编号" },
          { key: "name", label: "名称" },
          { key: "type", label: "类型" },
          { key: "status", label: "状态" },
          { key: "description", label: "备注" },
          { key: "createdAt", label: "创建时间" },
        ],
        data,
      );
    } catch (err) {
      logger.error("Export materials error", { error: err.message });
      response.fail(res, "导出失败，请稍后重试");
    }
  },
);

router.post(
  "/",
  auth,
  requirePermission("materials", "edit"),
  async (req, res) => {
    try {
      const {
        code,
        name,
        type,
        accountInfo,
        secretInfo,
        description,
        attachments,
      } = req.body;
      if (!code || !name) return response.fail(res, "编码和名称不能为空", 400);
      const existing = await Material.findOne({ code, deleted: false });
      if (existing) return response.fail(res, "物资编码已存在", 400);
      const material = new Material({
        code,
        name,
        type,
        accountInfo,
        secretInfo,
        description,
        attachments: attachments || [],
      });
      await material.save();
      await logAction(
        req.userId,
        "materials",
        "create",
        `创建物资: ${material.name}`,
        req.ip,
      );
      response.created(res, material);
    } catch (err) {
      logger.error("Create material error", { error: err.message });
      response.fail(res, "创建物资失败");
    }
  },
);

router.put(
  "/:id",
  auth,
  requirePermission("materials", "edit"),
  async (req, res) => {
    try {
      const material = await Material.findById(req.params.id);
      if (!material) return response.fail(res, "物资不存在", 404);
      [
        "code",
        "name",
        "type",
        "accountInfo",
        "secretInfo",
        "description",
        "status",
        "attachments",
      ].forEach((f) => {
        if (req.body[f] !== undefined) material[f] = req.body[f];
      });
      await material.save();
      await logAction(
        req.userId,
        "materials",
        "update",
        `更新物资: ${material.name}`,
        req.ip,
      );
      response.success(res, material);
    } catch (err) {
      logger.error("Update material error", { error: err.message });
      response.fail(res, "更新物资失败");
    }
  },
);

router.post(
  "/:id/borrow",
  auth,
  requirePermission("materials", "edit"),
  async (req, res) => {
    try {
      const { customerName, contactName, reason } = req.body;
      if (
        !customerName ||
        !reason ||
        typeof reason !== "string" ||
        reason.trim() === ""
      )
        return response.fail(res, "客户名称和原因不能为空", 400);
      const material = await Material.findById(req.params.id);
      if (!material) return response.fail(res, "物资不存在", 404);
      if (material.status !== "available")
        return response.fail(res, "物资当前不可借用", 400);
      const now = new Date();
      const expectedReturn = new Date(now);
      expectedReturn.setDate(expectedReturn.getDate() + 90);
      const User = require("../models/User");
      const user = await User.findById(req.userId).select("name").lean();
      material.borrowRecords.push({
        customerName,
        contactName: contactName || "",
        reason: reason.trim(),
        borrowedAt: now,
        expectedReturn,
        borrowedBy: user?.name || String(req.userId),
      });
      material.status = "inuse";
      await material.save();
      await logAction(
        req.userId,
        "materials",
        "borrow",
        `借用物资: ${material.name}, 客户: ${customerName}`,
        req.ip,
      );
      response.success(res, material.toJSON());
    } catch (err) {
      logger.error("Borrow error", { error: err.message });
      response.fail(res, "借用物资失败");
    }
  },
);

router.post(
  "/:id/return",
  auth,
  requirePermission("materials", "edit"),
  async (req, res) => {
    try {
      const material = await Material.findById(req.params.id);
      if (!material) return response.fail(res, "物资不存在", 404);
      if (material.status !== "inuse")
        return response.fail(res, "物资当前未处于借出状态", 400);
      const latest = material.borrowRecords[material.borrowRecords.length - 1];
      if (!latest || latest.returnedAt)
        return response.fail(res, "没有待归还的借用记录", 400);
      latest.returnedAt = new Date();
      material.status = "available";
      await material.save();
      await logAction(
        req.userId,
        "materials",
        "return",
        `归还物资: ${material.name}`,
        req.ip,
      );
      response.success(res, material.toJSON());
    } catch (err) {
      logger.error("Return error", { error: err.message });
      response.fail(res, "归还物资失败");
    }
  },
);

router.post(
  "/:id/upload",
  auth,
  requirePermission("materials", "edit"),
  upload.single("file"),
  async (req, res) => {
    try {
      const material = await Material.findById(req.params.id);
      if (!material) return response.fail(res, "物料不存在", 404);
      if (!req.file) return response.fail(res, "未选择文件", 400);
      material.attachments.push({
        name: Buffer.from(req.file.originalname, "latin1").toString("utf8"),
        url: `/uploads/materials/${req.file.filename}`,
        size: req.file.size,
        uploadedAt: new Date(),
      });
      await material.save();
      await logAction(
        req.userId,
        "materials",
        "upload",
        `上传附件到: ${material.name}`,
        req.ip,
      );
      response.success(res, material);
    } catch (err) {
      logger.error("Upload error", { error: err.message });
      response.fail(res, "上传失败");
    }
  },
);

router.put(
  "/:id/delete",
  auth,
  requirePermission("materials", "edit"),
  async (req, res) => {
    try {
      const item = await Material.findByIdAndUpdate(
        req.params.id,
        { deleted: true },
        { new: true },
      );
      if (!item) return response.fail(res, "不存在", 404);
      await logAction(
        req.userId,
        "materials",
        "delete",
        `删除物料: ${item.name}`,
        req.ip,
      );
      response.success(res, { message: "已删除" });
    } catch (err) {
      response.fail(res, "删除失败");
    }
  },
);

router.post(
  "/batch",
  auth,
  requirePermission("materials", "edit"),
  async (req, res) => {
    try {
      const { ids, action, value } = req.body;
      if (!ids || !Array.isArray(ids) || ids.length === 0)
        return response.fail(res, "请选择物料", 400);
      let update = {};
      if (action === "delete") update = { deleted: true };
      else if (action === "status" && value) update = { status: value };
      else return response.fail(res, "不支持的操作", 400);
      const result = await Material.updateMany({ _id: { $in: ids } }, update);
      await logAction(
        req.userId,
        "materials",
        "batch",
        `批量${action}: ${ids.length}个物料`,
        req.ip,
      );
      response.success(res, {
        message: `成功处理 ${result.modifiedCount} 个物料`,
      });
    } catch (err) {
      response.fail(res, "批量操作失败");
    }
  },
);

module.exports = router;
