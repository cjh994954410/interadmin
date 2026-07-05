const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const Customer = require("../models/Customer");
const Deployment = require("../models/Deployment");
const paginate = require("../utils/paginate");
const { exportCSV } = require("../utils/export");
const logger = require("../logger");
const response = require("../utils/response");

const router = express.Router();

// GET /api/customers - list with pagination, filter, search
router.get(
  "/",
  auth,
  requirePermission("customers", "view"),
  async (req, res) => {
    try {
      const result = await paginate(Customer, req.query, {
        exactFilters: ["stage", "branch", "salesPerson"],
        booleanFilters: ["isPaid"],
        searchFields: ["name", "manager", "notes", "systemInfo"],
        populate: [{ path: "createdBy", select: "name" }],
      });
      response.success(res, result);
    } catch (err) {
      logger.error("List customers error", { error: err.message });
      response.fail(res, "获取客户列表失败");
    }
  },
);

// GET /api/customers/export - CSV export
router.get(
  "/export",
  auth,
  requirePermission("customers", "view"),
  async (req, res) => {
    try {
      const filter = { deleted: false };
      if (req.query.stage) filter.stage = req.query.stage;
      const data = await Customer.find(filter).sort("-createdAt").lean();
      await logAction(
        req.userId,
        "customers",
        "export",
        `导出客户，数量: ${data.length}`,
        req.ip,
      );
      exportCSV(
        res,
        `客户列表_${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { key: "name", label: "客户名称" },
          { key: "manager", label: "客户经理" },
          { key: "branch", label: "所属支行" },
          { key: "stage", label: "营销阶段" },
          { key: "isPaid", label: "是否收费" },
          { key: "salesPerson", label: "销售" },
          { key: "systemInfo", label: "系统信息" },
          { key: "notes", label: "备注" },
          { key: "firstContactDate", label: "首次接触" },
          { key: "createdAt", label: "创建时间" },
        ],
        data,
      );
    } catch (err) {
      logger.error("Export customers error", { error: err.message });
      response.fail(res, "导出失败，请稍后重试");
    }
  },
);

// POST /api/customers - create customer
router.post(
  "/",
  auth,
  requirePermission("customers", "edit"),
  async (req, res) => {
    try {
      const {
        name,
        manager,
        managerPhone,
        branch,
        firstContactDate,
        salesPerson,
        isPaid,
        estimatedMarketingDate,
        otherPartners,
        systemInfo,
        notes,
        stage,
      } = req.body;
      if (!name) return response.fail(res, "客户名称不能为空", 400);
      const customer = new Customer({
        name,
        manager,
        managerPhone,
        branch,
        firstContactDate,
        salesPerson,
        isPaid,
        otherPartners,
        systemInfo,
        notes,
        stage: stage || "lead",
        createdBy: req.userId,
      });
      if (estimatedMarketingDate !== undefined)
        customer.estimatedMarketingDate = estimatedMarketingDate;
      await customer.save();
      await logAction(
        req.userId,
        "customers",
        "create",
        `创建客户: ${customer.name}`,
        req.ip,
      );
      response.created(res, customer);
    } catch (err) {
      logger.error("Create customer error", { error: err.message });
      response.fail(res, "创建客户失败");
    }
  },
);

// PUT /api/customers/:id - update customer
router.put(
  "/:id",
  auth,
  requirePermission("customers", "edit"),
  async (req, res) => {
    try {
      const customer = await Customer.findById(req.params.id);
      if (!customer) return response.fail(res, "客户不存在", 404);
      const prev = customer.toObject();
      const fields = [
        "name",
        "manager",
        "managerPhone",
        "branch",
        "firstContactDate",
        "salesPerson",
        "isPaid",
        "estimatedMarketingDate",
        "otherPartners",
        "systemInfo",
        "notes",
        "stage",
        "failReason",
        "transferredToDeploy",
      ];
      fields.forEach((f) => {
        if (req.body[f] !== undefined) customer[f] = req.body[f];
      });
      await customer.save();
      const changes = fields.filter((f) => {
        if (Array.isArray(prev[f]) || typeof prev[f] === "object") return false; // skip arrays/objects
        return String(prev[f]) !== String(customer[f]);
      });
      await logAction(
        req.userId,
        "customers",
        "update",
        `更新客户: ${customer.name}` +
          (changes.length ? ` (修改: ${changes.join(",")})` : ""),
        req.ip,
      );
      response.success(res, customer);
    } catch (err) {
      logger.error("Update customer error", { error: err.message });
      response.fail(res, "更新客户失败");
    }
  },
);

// POST /api/customers/:id/followup
router.post(
  "/:id/followup",
  auth,
  requirePermission("customers", "edit"),
  async (req, res) => {
    try {
      const { date, method, summary, nextStep, nextStepDate } = req.body;
      if (!date || !method || !summary)
        return response.fail(res, "日期、方式和总结不能为空", 400);
      const customer = await Customer.findById(req.params.id);
      if (!customer) return response.fail(res, "客户不存在", 404);
      customer.followUps.push({
        date,
        method,
        summary,
        nextStep: nextStep || "",
        nextStepDate: nextStepDate || "",
        createdBy: req.userId,
        createdByName: req.userName || "未知",
      });
      await customer.save();
      await logAction(
        req.userId,
        "customers",
        "followup",
        `添加跟进记录: ${customer.name}`,
        req.ip,
      );
      response.success(res, customer);
    } catch (err) {
      logger.error("Add followup error", { error: err.message });
      response.fail(res, "添加跟进记录失败");
    }
  },
);

// POST /api/customers/:id/transfer-deploy
router.post(
  "/:id/transfer-deploy",
  auth,
  requirePermission("customers", "edit"),
  async (req, res) => {
    try {
      const customer = await Customer.findById(req.params.id);
      if (!customer) return response.fail(res, "客户不存在", 404);
      customer.transferredToDeploy = true;
      await customer.save();
      const deployment = new Deployment({
        customerId: customer._id,
        customerName: customer.name,
        customerManager: customer.manager || "",
        branch: customer.branch || "",
        isPaid: customer.isPaid || false,
        systemInfo: customer.systemInfo || "",
        contactName: customer.manager || "",
        contactPhone: customer.managerPhone || "",
      });
      await deployment.save();
      await logAction(
        req.userId,
        "customers",
        "transfer-deploy",
        `移交部署: ${customer.name}`,
        req.ip,
      );
      response.success(res, { customer, deployment });
    } catch (err) {
      logger.error("Transfer deploy error", { error: err.message });
      response.fail(res, "移交部署失败");
    }
  },
);

// PUT /api/customers/:id/delete - soft delete
router.put(
  "/:id/delete",
  auth,
  requirePermission("customers", "edit"),
  async (req, res) => {
    try {
      const item = await Customer.findByIdAndUpdate(
        req.params.id,
        { deleted: true },
        { new: true },
      );
      if (!item) return response.fail(res, "不存在", 404);
      await logAction(
        req.userId,
        "customers",
        "delete",
        `删除客户: ${item.name}`,
        req.ip,
      );
      response.success(res, { message: "已删除" });
    } catch (err) {
      response.fail(res, "删除失败");
    }
  },
);

// POST /api/customers/batch - batch operations (delete, stage change)
router.post(
  "/batch",
  auth,
  requirePermission("customers", "edit"),
  async (req, res) => {
    try {
      const { ids, action, value } = req.body;
      if (!ids || !Array.isArray(ids) || ids.length === 0)
        return response.fail(res, "请选择客户", 400);
      let update = {};
      if (action === "delete") update = { deleted: true };
      else if (action === "stage" && value) update = { stage: value };
      else return response.fail(res, "不支持的操作", 400);
      const result = await Customer.updateMany({ _id: { $in: ids } }, update);
      await logAction(
        req.userId,
        "customers",
        "batch",
        `批量${action}: ${ids.length}个客户`,
        req.ip,
      );
      response.success(res, {
        message: `成功处理 ${result.modifiedCount} 个客户`,
      });
    } catch (err) {
      response.fail(res, "批量操作失败");
    }
  },
);

router.post(
  "/import",
  auth,
  requirePermission("customers", "edit"),
  async (req, res) => {
    try {
      const { customers } = req.body;
      if (!customers || !Array.isArray(customers) || customers.length === 0)
        return response.fail(res, "请提供客户数据", 400);
      const results = [];
      for (const item of customers) {
        if (!item.name) continue;
        const c = new Customer({
          name: item.name,
          manager: item.manager,
          branch: item.branch,
          stage: item.stage || "contact",
          salesPerson: item.salesPerson,
          isPaid: item.isPaid === "是" || item.isPaid === true,
          createdBy: req.userId,
        });
        await c.save();
        results.push(c);
      }
      await logAction(
        req.userId,
        "customers",
        "import",
        `批量导入${results.length}个客户`,
        req.ip,
      );
      response.created(res, { message: `成功导入 ${results.length} 个客户` });
    } catch (err) {
      response.fail(res, "导入失败");
    }
  },
);

// GET /api/customers/monthly-report — 跟进记录月报
router.get("/monthly-report", auth, async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);

    const customers = await Customer.find({ deleted: false }).lean();
    const rows = [];
    customers.forEach((c) => {
      (c.followUps || []).forEach((f) => {
        const d = f.createdAt ? new Date(f.createdAt) : null;
        if (d && d >= start && d < end) {
          rows.push({
            customerName: c.customerName,
            summary: f.summary || "",
            method: f.method || "",
            createdByName: f.createdByName || "",
            createdAt: d.toISOString().slice(0, 10),
          });
        }
      });
    });
    rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    response.success(res, { year, month, rows, total: rows.length });
  } catch (err) {
    response.fail(res, "获取月报失败");
  }
});

module.exports = router;
