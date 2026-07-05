const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const OpsCustomer = require("../models/OpsCustomer");
const paginate = require("../utils/paginate");
const { exportCSV } = require("../utils/export");
const logger = require("../logger");
const response = require("../utils/response");
const router = express.Router();

/** 将任意格式的上线日期统一为 YYYY-MM */
function normalizeGoLiveDate(val) {
  if (!val) return "";
  if (val instanceof Date) return val.toISOString().slice(0, 7);
  const s = String(val).trim();
  // 已是 YYYY-MM 格式
  if (/^\d{4}-\d{2}$/.test(s)) return s;
  // YYYY-MM-DD 或 ISO 格式
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 7);
  // 尝试 parse
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 7);
  // 中文格式 2026年6月 之类
  const m = s.match(/(\d{4})\s*年\s*(\d{1,2})/);
  if (m) return m[1] + "-" + m[2].padStart(2, "0");
  return s; // 无法识别则原样返回
}

router.get("/", auth, requirePermission("ops", "view"), async (req, res) => {
  try {
    const result = await paginate(OpsCustomer, req.query, {
      addFields: { latestLedgerAt: { $max: "$ledgers.createdAt" } },
      defaultSort: "-latestLedgerAt",
      exactFilters: ["status", "branch"],
      booleanFilters: ["isPaid", "isActive"],
      searchFields: [
        "customerName",
        "customerManager",
        "adminA",
        "adminB",
        "usageInfo",
        "goLiveDate",
      ],
      customFilter: (filters) => {
        const filter = {};
        if (filters.onePlusOne === true || filters.onePlusOne === "true")
          filter["serviceConnections.1"] = { $exists: true };
        else if (
          filters.onePlusOne === false ||
          filters.onePlusOne === "false"
        ) {
          filter.$or = [
            { serviceConnections: { $exists: false } },
            { serviceConnections: { $size: 0 } },
            { serviceConnections: { $size: 1 } },
          ];
        }
        return filter;
      },
    });
    // Compute isOnePlusOne from serviceConnections + displayCheckDate from ledgers
    result.data = result.data.map((item) => {
      const latestLedgerAt = item.latestLedgerAt
        ? new Date(item.latestLedgerAt).toISOString().slice(0, 10)
        : "";
      return {
        ...item,
        isOnePlusOne: (item.serviceConnections || []).length >= 2,
        displayCheckDate: latestLedgerAt || item.lastCheckDate || "",
      };
    });
    response.success(res, result);
  } catch (err) {
    logger.error("List ops error", { error: err.message });
    response.fail(res, "获取存量列表失败");
  }
});

router.get(
  "/export",
  auth,
  requirePermission("ops", "view"),
  async (req, res) => {
    try {
      const filter = { deleted: false };
      if (req.query.status) filter.status = req.query.status;
      let data = await OpsCustomer.find(filter).sort("-createdAt").lean();
      // Compute displayCheckDate from latest ledger, fallback to lastCheckDate
      data = data.map((item) => {
        const latestLedger = (item.ledgers || []).reduce((max, l) => {
          const d = l.createdAt ? new Date(l.createdAt) : null;
          return d && (!max || d > max) ? d : max;
        }, null);
        return {
          ...item,
          displayCheckDate: latestLedger
            ? latestLedger.toISOString().slice(0, 10)
            : item.lastCheckDate || "",
        };
      });
      await logAction(
        req.userId,
        "ops",
        "export",
        `导出存量客户，${data.length}条`,
        req.ip,
      );
      exportCSV(
        res,
        `存量管理_${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { key: "customerName", label: "客户名称" },
          { key: "branch", label: "所属支行" },
          { key: "customerManager", label: "客户经理" },
          { key: "isPaid", label: "收费" },
          { key: "isActive", label: "活跃" },
          { key: "status", label: "状态" },
          { key: "goLiveDate", label: "上线时间" },
          { key: "adminA", label: "管理员A" },
          { key: "adminB", label: "管理员B" },
          { key: "displayCheckDate", label: "最近巡检" },
        ],
        data,
      );
    } catch (err) {
      logger.error("Export ops error", { error: err.message });
      response.fail(res, "导出失败，请稍后重试");
    }
  },
);

router.post("/", auth, requirePermission("ops", "edit"), async (req, res) => {
  try {
    const {
      customerName,
      customerManager,
      branch,
      isPaid,
      isActive,
      goLiveDate: rawGoLiveDate,
      status,
      usageInfo,
      adminA,
      adminB,
      serviceConnections,
      erpSystems,
      lastCheckDate,
    } = req.body;
    if (!customerName) return response.fail(res, "客户名称不能为空", 400);
    const normGoLiveDate = normalizeGoLiveDate(rawGoLiveDate);
    const opsCustomer = new OpsCustomer({
      customerName,
      customerManager,
      branch,
      isPaid: isPaid || false,
      goLiveDate: normGoLiveDate,
      status: status || "normal",
      isActive: isActive || false,
      usageInfo,
      adminA,
      adminB,
      serviceConnections,
      erpSystems,
      lastCheckDate,
    });
    await opsCustomer.save();
    await logAction(
      req.userId,
      "ops",
      "create",
      `创建运维客户: ${opsCustomer.customerName}`,
      req.ip,
    );
    response.created(res, opsCustomer);
  } catch (err) {
    logger.error("Create ops error", { error: err.message });
    response.fail(res, "创建运维客户失败");
  }
});

router.post(
  "/import",
  auth,
  requirePermission("ops", "edit"),
  async (req, res) => {
    try {
      const { customers } = req.body;
      if (!customers || !Array.isArray(customers) || customers.length === 0)
        return response.fail(res, "请提供需要导入的客户数据", 400);
      const results = [];
      for (const item of customers) {
        if (!item.customerName) continue;
        const opsCustomer = await OpsCustomer.findOneAndUpdate(
          { customerName: item.customerName, deleted: false },
          {
            $set: {
              customerManager: item.customerManager,
              branch: item.branch,
              isPaid: item.isPaid || false,
              goLiveDate: normalizeGoLiveDate(item.goLiveDate),
              status: item.status || "normal",
              usageInfo: item.usageInfo,
              adminA: item.adminA,
              adminB: item.adminB,
              serviceConnections: item.serviceConnections,
              lastCheckDate: item.lastCheckDate,
            },
          },
          { upsert: true, new: true },
        );
        results.push(opsCustomer);
      }
      await logAction(
        req.userId,
        "ops",
        "import",
        `批量导入运维客户，数量: ${results.length}`,
        req.ip,
      );
      response.created(res, {
        message: `成功导入 ${results.length} 个客户`,
        customers: results,
      });
    } catch (err) {
      logger.error("Bulk import error", { error: err.message });
      response.fail(res, "批量导入失败");
    }
  },
);

router.put("/:id", auth, requirePermission("ops", "edit"), async (req, res) => {
  try {
    const opsCustomer = await OpsCustomer.findById(req.params.id);
    if (!opsCustomer) return response.fail(res, "运维客户不存在", 404);
    const {
      customerName,
      customerManager,
      branch,
      isPaid,
      goLiveDate: rawGoLiveDate2,
      status,
      isActive,
      lastCheckDate,
      lastCheckBy,
      usageInfo,
      adminA,
      adminB,
      serviceConnections,
    } = req.body;
    req.body.goLiveDate = normalizeGoLiveDate(rawGoLiveDate2);
    if (status !== undefined && status !== opsCustomer.status) {
      opsCustomer.statusHistory.push({
        from: opsCustomer.status,
        to: status,
        changedBy: req.userId,
        changedAt: new Date(),
      });
    }
    const fields = [
      "customerName",
      "customerManager",
      "branch",
      "isPaid",
      "goLiveDate",
      "status",
      "isActive",
      "lastCheckDate",
      "lastCheckBy",
      "usageInfo",
      "adminA",
      "adminB",
      "serviceConnections",
      "product",
      "erpSystems",
      "ledgers",
    ];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) opsCustomer[f] = req.body[f];
    });
    await opsCustomer.save();
    await logAction(
      req.userId,
      "ops",
      "update",
      `更新运维客户: ${opsCustomer.customerName}`,
      req.ip,
    );
    response.success(res, opsCustomer);
  } catch (err) {
    logger.error("Update ops error", { error: err.message });
    response.fail(res, "更新运维客户失败");
  }
});

router.post(
  "/:id/ledger",
  auth,
  requirePermission("ops", "edit"),
  async (req, res) => {
    try {
      const { content, tags } = req.body;
      if (!content) return response.fail(res, "台账内容不能为空", 400);
      const opsCustomer = await OpsCustomer.findById(req.params.id);
      if (!opsCustomer) return response.fail(res, "运维客户不存在", 404);
      opsCustomer.ledgers.push({
        content,
        tags: tags || [],
        createdBy: req.userId,
        createdByName: req.userName || "未知",
      });
      await opsCustomer.save();
      await logAction(
        req.userId,
        "ops",
        "ledger",
        `添加台账: ${opsCustomer.customerName}`,
        req.ip,
      );
      response.success(res, opsCustomer);
    } catch (err) {
      logger.error("Add ledger error", { error: err.message });
      response.fail(res, "添加台账失败");
    }
  },
);

router.put(
  "/:id/delete",
  auth,
  requirePermission("ops", "edit"),
  async (req, res) => {
    try {
      const item = await OpsCustomer.findByIdAndUpdate(
        req.params.id,
        { deleted: true },
        { new: true },
      );
      if (!item) return response.fail(res, "不存在", 404);
      await logAction(
        req.userId,
        "ops",
        "delete",
        `删除运维客户: ${item.customerName}`,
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
  requirePermission("ops", "edit"),
  async (req, res) => {
    try {
      const { ids, action, value } = req.body;
      if (!ids || !Array.isArray(ids) || ids.length === 0)
        return response.fail(res, "请选择客户", 400);
      let update = {};
      if (action === "delete") update = { deleted: true };
      else if (action === "status" && value) update = { status: value };
      else return response.fail(res, "不支持的操作", 400);
      const result = await OpsCustomer.updateMany(
        { _id: { $in: ids } },
        update,
      );
      await logAction(
        req.userId,
        "ops",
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

// GET /api/ops/monthly-report — 月报台账汇总
router.get("/monthly-report", auth, async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);

    const customers = await OpsCustomer.find({ deleted: false }).lean();
    const rows = [];
    customers.forEach((c) => {
      (c.ledgers || []).forEach((l) => {
        const d = l.createdAt ? new Date(l.createdAt) : null;
        if (d && d >= start && d < end) {
          rows.push({
            customerName: c.customerName,
            content: l.content,
            createdByName: l.createdByName || "",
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
