const express = require("express");
const mongoose = require("mongoose");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const Deployment = require("../models/Deployment");
const OpsCustomer = require("../models/OpsCustomer");
const paginate = require("../utils/paginate");
const { exportCSV } = require("../utils/export");
const logger = require("../logger");
const response = require("../utils/response");
const router = express.Router();

router.get(
  "/",
  auth,
  requirePermission("deployments", "view"),
  async (req, res) => {
    try {
      const result = await paginate(Deployment, req.query, {
        exactFilters: ["status", "blocked", "product"],
        searchFields: ["customerName", "contactName"],
        populate: [{ path: "deployer", select: "name" }],
      });
      response.success(res, result);
    } catch (err) {
      logger.error("List deployments error", { error: err.message });
      response.fail(res, "获取部署列表失败");
    }
  },
);

router.get(
  "/export",
  auth,
  requirePermission("deployments", "view"),
  async (req, res) => {
    try {
      const filter = { deleted: false };
      if (req.query.status) filter.status = req.query.status;
      const data = await Deployment.find(filter).sort("-createdAt").lean();
      await logAction(
        req.userId,
        "deployments",
        "export",
        `导出部署，${data.length}条`,
        req.ip,
      );
      exportCSV(
        res,
        `部署列表_${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { key: "customerName", label: "客户名称" },
          { key: "product", label: "产品" },
          { key: "status", label: "状态" },
          { key: "contactName", label: "联系人" },
          { key: "blocked", label: "是否受阻" },
          { key: "blockReason", label: "受阻原因" },
          { key: "estimatedGoLive", label: "预计上线" },
          { key: "createdAt", label: "创建时间" },
        ],
        data,
      );
    } catch (err) {
      logger.error("Export deployments error", { error: err.message });
      response.fail(res, "导出失败，请稍后重试");
    }
  },
);

router.post(
  "/",
  auth,
  requirePermission("deployments", "edit"),
  async (req, res) => {
    try {
      const {
        customerId,
        customerName,
        customerManager,
        branch,
        isPaid,
        product,
        systemInfo,
        deployer,
        deployerName,
        contactName,
        contactPhone,
        estimatedGoLive,
        tasks,
      } = req.body;
      if (!customerName) return response.fail(res, "客户名称不能为空", 400);
      const deployment = new Deployment({
        customerId,
        customerName,
        customerManager,
        branch,
        isPaid,
        product,
        systemInfo,
        deployer: deployer || req.userId,
        deployerName,
        contactName,
        contactPhone,
        estimatedGoLive,
        tasks: tasks || [],
      });
      await deployment.save();
      await logAction(
        req.userId,
        "deployments",
        "create",
        `创建部署: ${deployment.customerName}`,
        req.ip,
      );
      response.created(res, deployment);
    } catch (err) {
      logger.error("Create deployment error", { error: err.message });
      response.fail(res, "创建部署失败");
    }
  },
);

router.put(
  "/:id",
  auth,
  requirePermission("deployments", "edit"),
  async (req, res) => {
    try {
      const deployment = await Deployment.findById(req.params.id);
      if (!deployment) return response.fail(res, "部署不存在", 404);
      const prev = deployment.toObject();
      const fields = [
        "customerId",
        "customerName",
        "customerManager",
        "branch",
        "isPaid",
        "product",
        "systemInfo",
        "status",
        "deployer",
        "deployerName",
        "contactName",
        "contactPhone",
        "estimatedGoLive",
        "tasks",
        "blocked",
        "blockReason",
      ];
      fields.forEach((f) => {
        if (req.body[f] !== undefined) deployment[f] = req.body[f];
      });
      await deployment.save();
      const changes = fields.filter(
        (f) => String(prev[f]) !== String(deployment[f]),
      );
      await logAction(
        req.userId,
        "deployments",
        "update",
        `更新部署: ${deployment.customerName}` +
          (changes.length ? ` (修改: ${changes.join(",")})` : ""),
        req.ip,
      );
      response.success(res, deployment);
    } catch (err) {
      logger.error("Update deployment error", { error: err.message });
      response.fail(res, "更新部署失败");
    }
  },
);

router.post(
  "/:id/go-live",
  auth,
  requirePermission("deployments", "edit"),
  async (req, res) => {
    try {
      const deployment = await Deployment.findById(req.params.id);
      if (!deployment) return response.fail(res, "部署不存在", 404);
      if (deployment.status === "live")
        return response.fail(res, "该部署已上线，不可重复操作", 400);
      const existingOps = await OpsCustomer.findOne({
        customerName: deployment.customerName,
        deleted: false,
      });
      if (existingOps)
        return res
          .status(400)
          .json({ message: "该客户已存在于存量管理中，请勿重复上线" });
      deployment.status = "live";
      await deployment.save();
      const opsCustomer = new OpsCustomer({
        customerName: deployment.customerName,
        customerManager: deployment.customerManager || "",
        branch: deployment.branch || "",
        isPaid: deployment.isPaid || false,
        goLiveDate: new Date().toISOString().slice(0, 7),
        status: "normal",
        adminA: deployment.contactName || "",
        product: deployment.product || "",
        erpSystems: deployment.systemInfo ? [deployment.systemInfo] : [],
      });
      await opsCustomer.save();
      await logAction(
        req.userId,
        "deployments",
        "go-live",
        `上线: ${deployment.customerName}`,
        req.ip,
      );
      response.success(res, { deployment, opsCustomer });
    } catch (err) {
      logger.error("Go-live error", { error: err.message });
      response.fail(res, "上线操作失败");
    }
  },
);

router.put(
  "/:id/delete",
  auth,
  requirePermission("deployments", "edit"),
  async (req, res) => {
    try {
      const item = await Deployment.findByIdAndUpdate(
        req.params.id,
        { deleted: true },
        { new: true },
      );
      if (!item) return response.fail(res, "不存在", 404);
      await logAction(
        req.userId,
        "deployments",
        "delete",
        `删除部署: ${item.customerName}`,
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
  requirePermission("deployments", "edit"),
  async (req, res) => {
    try {
      const { ids, action, value } = req.body;
      if (!ids || !Array.isArray(ids) || ids.length === 0)
        return response.fail(res, "请选择部署", 400);
      let update = {};
      if (action === "delete") update = { deleted: true };
      else if (action === "status" && value) update = { status: value };
      else return response.fail(res, "不支持的操作", 400);
      const result = await Deployment.updateMany({ _id: { $in: ids } }, update);
      await logAction(
        req.userId,
        "deployments",
        "batch",
        `批量${action}: ${ids.length}个部署`,
        req.ip,
      );
      response.success(res, {
        message: `成功处理 ${result.modifiedCount} 个部署`,
      });
    } catch (err) {
      response.fail(res, "批量操作失败");
    }
  },
);

module.exports = router;
