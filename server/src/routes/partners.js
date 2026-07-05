const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const Bank = require("../models/Bank");
const paginate = require("../utils/paginate");
const logger = require("../logger");
const response = require("../utils/response");
const router = express.Router();

router.get("/", auth, requirePermission("partners", "view"), async (req, res) => {
  try {
    const result = await paginate(Bank, req.query, {
      searchFields: ["name"],
      sort: "name",
    });
    response.success(res, result);
  } catch (err) {
    logger.error("List partners error", { error: err.message });
    response.fail(res, "获取服务列表失败");
  }
});

router.post("/", auth, requirePermission("partners", "edit"), async (req, res) => {
  try {
    let {
      name,
      icon,
      accessCount,
      procedure,
      launchPath,
      problems,
      relatedMaterials,
    } = req.body;
    if (!name) return response.fail(res, "服务名称不能为空", 400);
    if (
      Array.isArray(procedure) &&
      procedure.length > 0 &&
      typeof procedure[0] === "string"
    )
      procedure = procedure.map((s, i) => ({ step: i + 1, content: s }));
    const partner = new Bank({
      name,
      icon,
      accessCount,
      procedure,
      launchPath,
      problems,
      relatedMaterials,
    });
    await partner.save();
    await logAction(
      req.userId,
      "partners",
      "create",
      `创建服务: ${partner.name}`,
      req.ip,
    );
    response.created(res, partner);
  } catch (err) {
    logger.error("Create partner error", { error: err.message });
    response.fail(res, "创建服务失败");
  }
});

router.put(
  "/:id",
  auth,
  requirePermission("partners", "edit"),
  async (req, res) => {
    try {
      const partner = await Bank.findById(req.params.id);
      if (!partner) return response.fail(res, "服务不存在", 404);
      const {
        name,
        icon,
        accessCount,
        launchPath,
        problems,
        relatedMaterials,
      } = req.body;
      let { procedure } = req.body;
      if (
        Array.isArray(procedure) &&
        procedure.length > 0 &&
        typeof procedure[0] === "string"
      )
        procedure = procedure.map((s, i) => ({ step: i + 1, content: s }));
      if (name !== undefined) partner.name = name;
      if (icon !== undefined) partner.icon = icon;
      if (procedure !== undefined) partner.procedure = procedure;
      if (launchPath !== undefined) partner.launchPath = launchPath;
      if (problems !== undefined) partner.problems = problems;
      if (relatedMaterials !== undefined)
        partner.relatedMaterials = relatedMaterials;
      if (accessCount !== undefined) partner.accessCount = accessCount;
      await partner.save();
      await logAction(
        req.userId,
        "partners",
        "update",
        `更新服务: ${partner.name}`,
        req.ip,
      );
      response.success(res, partner);
    } catch (err) {
      logger.error("Update partner error", { error: err.message });
      response.fail(res, "更新服务失败");
    }
  },
);

router.put(
  "/:id/delete",
  auth,
  requirePermission("partners", "edit"),
  async (req, res) => {
    try {
      const item = await Bank.findByIdAndUpdate(
        req.params.id,
        { deleted: true },
        { new: true },
      );
      if (!item) return response.fail(res, "不存在", 404);
      await logAction(
        req.userId,
        "partners",
        "delete",
        `删除服务: ${item.name}`,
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
  requirePermission("partners", "edit"),
  async (req, res) => {
    try {
      const { ids, action } = req.body;
      if (!ids || !Array.isArray(ids) || ids.length === 0)
        return response.fail(res, "请选择服务", 400);
      if (action === "delete") {
        await Bank.updateMany({ _id: { $in: ids } }, { deleted: true });
        return response.success(res, { message: "已删除" });
      }
      response.fail(res, "不支持的操作", 400);
    } catch (err) {
      response.fail(res, "批量操作失败");
    }
  },
);

module.exports = router;
