const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const Requirement = require("../models/Requirement");
const paginate = require("../utils/paginate");
const logger = require("../logger");
const response = require("../utils/response");

const router = express.Router();

// Ensure uploads dir exists (best-effort — server admin should ensure write permission)
const uploadsDir = path.join(__dirname, "..", "..", "uploads", "requirements");
try {
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
} catch (_) {
  // dir creation may fail if parent is not writable — upload will still fail
  // with a clear error via the multer wrapper below
}

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (req, file, cb) =>
    cb(
      null,
      Date.now() +
        "-" +
        Math.round(Math.random() * 1e9) +
        path.extname(file.originalname),
    ),
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB

// GET /api/requirements - list with pagination, filter by status, search
router.get(
  "/",
  auth,
  requirePermission("requirements", "view"),
  async (req, res) => {
    try {
      const result = await paginate(Requirement, req.query, {
        exactFilters: ["status", "priority", "system"],
        searchFields: ["title", "customer", "description"],
        populate: [{ path: "assignee", select: "name username" }],
      });
      response.success(res, result);
    } catch (err) {
      logger.error("List requirements error", { error: err.message });
      response.fail(res, "获取需求列表失败");
    }
  },
);

// POST /api/requirements - create requirement
router.post(
  "/",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const {
        title,
        system,
        customer,
        submitter,
        follower,
        priority,
        description,
        dueDate,
        submitDate,
      } = req.body;
      if (!title || !system) {
        return response.fail(res, "标题和系统不能为空", 400);
      }

      const requirement = new Requirement({
        title,
        system,
        customer: customer || "--",
        submitter: submitter || "",
        follower: follower || "",
        priority: priority || "P2",
        description: description || "",
        dueDate: dueDate || undefined,
        submitDate: submitDate || undefined,
        createdBy: req.userId,
      });

      await requirement.save();

      await logAction(
        req.userId,
        "requirements",
        "create",
        `创建需求: ${requirement.title}`,
        req.ip,
      );

      response.created(res, requirement);
    } catch (err) {
      logger.error("Create requirement error", { error: err.message });
      response.fail(res, "创建需求失败");
    }
  },
);

// PUT /api/requirements/:id - update requirement
router.put(
  "/:id",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const requirement = await Requirement.findById(req.params.id);
      if (!requirement) {
        return response.fail(res, "需求不存在", 404);
      }

      const {
        title,
        system,
        customer,
        submitter,
        follower,
        priority,
        status,
        flags,
        description,
        screenshots,
        assignee,
        reporter,
        dueDate,
        submitDate,
        ledgers,
      } = req.body;
      if (title !== undefined) requirement.title = title;
      if (system !== undefined) requirement.system = system;
      if (customer !== undefined) requirement.customer = customer;
      if (submitter !== undefined) requirement.submitter = submitter;
      if (follower !== undefined) requirement.follower = follower;
      if (priority !== undefined) requirement.priority = priority;
      if (status !== undefined && status !== requirement.status) {
        requirement.statusHistory.push({
          from: requirement.status,
          to: status,
          changedBy: req.userId,
          changedAt: new Date(),
        });
        requirement.status = status;
      } else if (status !== undefined) {
        requirement.status = status;
      }
      if (flags !== undefined) requirement.flags = flags;
      if (description !== undefined) requirement.description = description;
      if (screenshots !== undefined) requirement.screenshots = screenshots;
      if (assignee !== undefined) requirement.assignee = assignee;
      if (reporter !== undefined) requirement.reporter = reporter;
      if (dueDate !== undefined) requirement.dueDate = dueDate;
      if (submitDate !== undefined) requirement.submitDate = submitDate;
      if (ledgers !== undefined) requirement.ledgers = ledgers;

      await requirement.save();

      await logAction(
        req.userId,
        "requirements",
        "update",
        `更新需求: ${requirement.title}`,
        req.ip,
      );

      response.success(res, requirement);
    } catch (err) {
      logger.error("Update requirement error", { error: err.message });
      response.fail(res, "更新需求失败");
    }
  },
);

// POST /api/requirements/:id/ledger — add ledger entry
router.post(
  "/:id/ledger",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const { content, tags } = req.body;
      if (!content) return response.fail(res, "台账内容不能为空", 400);
      const requirement = await Requirement.findById(req.params.id);
      if (!requirement) return response.fail(res, "需求不存在", 404);
      requirement.ledgers.push({
        content,
        tags: tags || [],
        createdBy: req.userId,
        createdByName: req.userName || "未知",
      });
      await requirement.save();
      await logAction(
        req.userId,
        "requirements",
        "ledger",
        `添加台账: ${requirement.title}`,
        req.ip,
      );
      response.success(res, requirement);
    } catch (err) {
      logger.error("Add requirement ledger error", { error: err.message });
      response.fail(res, "添加台账失败");
    }
  },
);

// PUT /api/requirements/:id/delete - soft delete
router.put(
  "/:id/delete",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const item = await Requirement.findByIdAndUpdate(
        req.params.id,
        { deleted: true },
        { new: true },
      );
      if (!item) return response.fail(res, "不存在", 404);
      response.success(res, { message: "已删除" });
    } catch (err) {
      response.fail(res, "删除失败");
    }
  },
);

// GET /api/requirements/export?ids=id1,id2 - export as CSV
router.get(
  "/export",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const ids = (req.query.ids || "").split(",").filter(Boolean);
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return response.fail(res, "请选择需要导出的需求", 400);
      }

      const items = await Requirement.find({
        _id: { $in: ids },
        deleted: false,
      })
        .populate("assignee", "name username")
        .lean();

      if (items.length === 0) {
        return response.fail(res, "未找到需要导出的需求", 404);
      }

      await logAction(
        req.userId,
        "requirements",
        "export",
        `导出需求，数量: ${items.length}`,
        req.ip,
      );

      const cols = [
        { k: "title", l: "需求名称" },
        { k: "system", l: "所属系统" },
        { k: "customer", l: "客户" },
        { k: "priority", l: "优先级" },
        { k: "status", l: "状态" },
        { k: "description", l: "描述" },
      ];
      const statusMap = {
        draft: "撰写",
        submitted: "已提交",
        following: "跟进中",
        testing: "测试中",
        released: "已发布",
      };
      const header = "﻿" + cols.map((c) => `"${c.l}"`).join(",");
      const rows = items.map((item) =>
        cols
          .map((c) => {
            let v =
              c.k === "status"
                ? statusMap[item[c.k]] || item[c.k]
                : (item[c.k] ?? "");
            return `"${String(v).replace(/"/g, '""')}"`;
          })
          .join(","),
      );
      const csv = [header, ...rows].join("\n");

      const fn = encodeURIComponent(
        `需求报送_${new Date().toISOString().slice(0, 10)}.csv`,
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename*=UTF-8''${fn}`,
      );
      res.send(csv);
    } catch (err) {
      logger.error("Export requirements error", { error: err.message });
      response.fail(res, "导出请求失败");
    }
  },
);

// POST /api/requirements/:id/upload — upload images/attachments
router.post(
  "/:id/upload",
  auth,
  requirePermission("requirements", "edit"),
  // Wrap multer to catch its errors before they hit the global error handler
  (req, res, next) => {
    upload.array("files", 10)(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return response.fail(res, "文件大小超过10MB限制", 413);
        }
        if (err.code === "LIMIT_FILE_COUNT") {
          return response.fail(res, "单次最多上传10个文件", 413);
        }
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          return response.fail(res, "上传字段名不匹配", 400);
        }
        logger.error("Multer upload error", {
          error: err.message,
          code: err.code,
          stack: err.stack,
        });
        return response.fail(res, "文件上传失败，请稍后重试", 400);
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const requirement = await Requirement.findById(req.params.id);
      if (!requirement) return response.fail(res, "需求不存在", 404);
      if (!req.files || req.files.length === 0)
        return response.fail(res, "未选择文件", 400);

      const urls = req.files.map((f) => `/uploads/requirements/${f.filename}`);
      requirement.screenshots = [...(requirement.screenshots || []), ...urls];
      await requirement.save();
      await logAction(
        req.userId,
        "requirements",
        "upload",
        `上传${req.files.length}个附件: ${requirement.title}`,
        req.ip,
      );
      response.success(res, requirement);
    } catch (err) {
      logger.error("Upload to requirement error", {
        error: err.message,
        stack: err.stack,
      });
      response.fail(res, "上传失败，请稍后重试");
    }
  },
);

// DELETE /api/requirements/:id/screenshot/:index — remove a screenshot
router.delete(
  "/:id/screenshot/:index",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const requirement = await Requirement.findById(req.params.id);
      if (!requirement) return response.fail(res, "需求不存在", 404);
      const idx = parseInt(req.params.index);
      if (idx >= 0 && idx < (requirement.screenshots || []).length) {
        const url = requirement.screenshots[idx];
        requirement.screenshots.splice(idx, 1);
        await requirement.save();
        // Clean up disk file
        if (url) {
          const filePath = path.join(__dirname, "../../public", url);
          fs.unlink(filePath, () => {}); // fire-and-forget
        }
      }
      response.success(res, requirement);
    } catch (err) {
      response.fail(res, "删除附件失败");
    }
  },
);

router.post(
  "/import",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const { requirements } = req.body;
      if (
        !requirements ||
        !Array.isArray(requirements) ||
        requirements.length === 0
      )
        return response.fail(res, "请提供需求数据", 400);
      const results = [];
      for (const item of requirements) {
        if (!item.title) continue;
        const r = new Requirement({
          title: item.title,
          system: item.system || "InterAdmin",
          customer: item.customer || "--",
          priority: item.priority || "P2",
          description: item.description || "",
          createdBy: req.userId,
        });
        await r.save();
        results.push(r);
      }
      await logAction(
        req.userId,
        "requirements",
        "import",
        `批量导入${results.length}条需求`,
        req.ip,
      );
      response.created(res, { message: `成功导入 ${results.length} 条需求` });
    } catch (err) {
      response.fail(res, "导入失败");
    }
  },
);

// POST /api/requirements/batch — batch delete + status change
router.post(
  "/batch",
  auth,
  requirePermission("requirements", "edit"),
  async (req, res) => {
    try {
      const { ids, action, value } = req.body;
      if (!ids || !Array.isArray(ids) || ids.length === 0)
        return response.fail(res, "请选择需求", 400);
      let update = {};
      if (action === "delete") update = { deleted: true };
      else if (action === "status" && value) update = { status: value };
      else return response.fail(res, "不支持的操作", 400);
      const result = await Requirement.updateMany(
        { _id: { $in: ids } },
        update,
      );
      await logAction(
        req.userId,
        "requirements",
        "batch",
        `批量${action}: ${ids.length}个需求`,
        req.ip,
      );
      response.success(res, {
        message: `成功处理 ${result.modifiedCount} 个需求`,
      });
    } catch (err) {
      response.fail(res, "批量操作失败");
    }
  },
);

// GET /api/requirements/monthly-report — 需求台账月报
router.get("/monthly-report", auth, async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);
    const reqs = await Requirement.find({ deleted: false }).lean();
    const rows = [];
    reqs.forEach((r) => {
      (r.ledgers || []).forEach((l) => {
        const d = l.createdAt ? new Date(l.createdAt) : null;
        if (d && d >= start && d < end) {
          rows.push({
            title: r.title,
            system: r.system || "",
            customer: r.customer || "",
            status: r.status,
            content: l.content || "",
            tags: l.tags || [],
            createdByName: l.createdByName || "",
            createdAt: d.toISOString().slice(0, 10),
          });
        }
      });
    });
    rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    response.success(res, { year, month, rows, total: rows.length });
  } catch (err) {
    response.fail(res, "获取需求月报失败");
  }
});

module.exports = router;
