const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const ErpIntegration = require("../models/ErpIntegration");
const paginate = require("../utils/paginate");
const logger = require("../logger");
const response = require("../utils/response");
const router = express.Router();

router.get("/", auth, requirePermission("erp", "view"), async (req, res) => {
  try {
    const result = await paginate(ErpIntegration, req.query, {
      exactFilters: ["status"],
      searchFields: ["vendor", "version"],
      populate: [{ path: "owner", select: "name" }],
    });
    response.success(res, result);
  } catch (err) {
    logger.error("List ERP error", { error: err.message });
    response.fail(res, "获取ERP列表失败");
  }
});

router.post("/", auth, requirePermission("erp", "edit"), async (req, res) => {
  try {
    const {
      vendor,
      version,
      status,
      owner,
      techNotes,
      customers,
      apis,
      apiVersions,
    } = req.body;
    if (!vendor) return response.fail(res, "供应商不能为空", 400);
    const integration = new ErpIntegration({
      vendor,
      version,
      status: status || "progress",
      owner: owner || "",
      techNotes,
      customers: customers || [],
      apis: apis || [],
      apiVersions: apiVersions || [],
    });
    await integration.save();
    await logAction(
      req.userId,
      "erp",
      "create",
      `创建ERP对接: ${integration.vendor}`,
      req.ip,
    );
    response.created(res, integration);
  } catch (err) {
    logger.error("Create ERP error", { error: err.message });
    response.fail(res, "创建ERP对接失败");
  }
});

router.put("/:id", auth, requirePermission("erp", "edit"), async (req, res) => {
  try {
    const integration = await ErpIntegration.findById(req.params.id);
    if (!integration) return response.fail(res, "ERP对接不存在", 404);
    [
      "vendor",
      "version",
      "status",
      "owner",
      "techNotes",
      "customers",
      "apis",
      "apiVersions",
    ].forEach((f) => {
      if (req.body[f] !== undefined) integration[f] = req.body[f];
    });
    await integration.save();
    await logAction(
      req.userId,
      "erp",
      "update",
      `更新ERP对接: ${integration.vendor}`,
      req.ip,
    );
    response.success(res, integration);
  } catch (err) {
    logger.error("Update ERP error", { error: err.message });
    response.fail(res, "更新ERP对接失败");
  }
});

router.put(
  "/:id/delete",
  auth,
  requirePermission("erp", "edit"),
  async (req, res) => {
    try {
      const integration = await ErpIntegration.findByIdAndUpdate(
        req.params.id,
        { deleted: true },
        { new: true },
      );
      if (!integration) return response.fail(res, "不存在", 404);
      await logAction(
        req.userId,
        "erp",
        "delete",
        `删除ERP对接: ${integration.vendor}`,
        req.ip,
      );
      response.success(res, { message: "已删除" });
    } catch (err) {
      response.fail(res, "删除失败");
    }
  },
);

// POST /api/erp/batch — batch delete + status change
router.post(
  "/batch",
  auth,
  requirePermission("erp", "edit"),
  async (req, res) => {
    try {
      const { ids, action, value } = req.body;
      if (!ids || !Array.isArray(ids) || ids.length === 0)
        return response.fail(res, "请选择ERP项目", 400);
      let update = {};
      if (action === "delete") update = { deleted: true };
      else if (action === "status" && value) update = { status: value };
      else return response.fail(res, "不支持的操作", 400);
      const result = await ErpIntegration.updateMany(
        { _id: { $in: ids } },
        update,
      );
      await logAction(
        req.userId,
        "erp",
        "batch",
        `批量${action}: ${ids.length}个ERP`,
        req.ip,
      );
      response.success(res, {
        message: `成功处理 ${result.modifiedCount} 个项目`,
      });
    } catch (err) {
      response.fail(res, "批量操作失败");
    }
  },
);

module.exports = router;
