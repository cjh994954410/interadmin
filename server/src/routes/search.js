/**
 * Unified cross-module search — GET /api/search?q=keyword
 */
const express = require("express");
const { auth } = require("../middleware/auth");
const User = require("../models/User");
const Customer = require("../models/Customer");
const Requirement = require("../models/Requirement");
const Deployment = require("../models/Deployment");
const OpsCustomer = require("../models/OpsCustomer");
const Material = require("../models/Material");
const Bank = require("../models/Bank");
const ErpIntegration = require("../models/ErpIntegration");
const logger = require("../logger");
const response = require("../utils/response");

const router = express.Router();

const MODULES = [
  {
    key: "requirements",
    label: "需求管理",
    route: "/requirements",
    icon: "📋",
    model: Requirement,
    searchFields: ["title", "customer", "description"],
    titleField: "title",
    subField: "customer",
  },
  {
    key: "customers",
    label: "客户营销",
    route: "/customers",
    icon: "🏢",
    model: Customer,
    searchFields: ["name", "manager", "notes", "systemInfo"],
    titleField: "name",
    subField: "branch",
  },
  {
    key: "deployments",
    label: "部署跟踪",
    route: "/deployments",
    icon: "🚀",
    model: Deployment,
    searchFields: ["customerName", "contactName"],
    titleField: "customerName",
    subField: "product",
  },
  {
    key: "ops",
    label: "存量管理",
    route: "/ops",
    icon: "🔧",
    model: OpsCustomer,
    searchFields: [
      "customerName",
      "customerManager",
      "adminA",
      "adminB",
      "usageInfo",
    ],
    titleField: "customerName",
    subField: "branch",
  },
  {
    key: "materials",
    label: "测试物料",
    route: "/materials",
    icon: "📦",
    model: Material,
    searchFields: ["code", "name", "description", "accountInfo"],
    titleField: "name",
    subField: "code",
  },
  {
    key: "partners",
    label: "服务对接",
    route: "/partners",
    icon: "🏦",
    model: Bank,
    searchFields: ["name"],
    titleField: "name",
    subField: "launchPath",
  },
  {
    key: "erp",
    label: "ERP开发",
    route: "/erp",
    icon: "💻",
    model: ErpIntegration,
    searchFields: ["vendor", "version"],
    titleField: "vendor",
    subField: "version",
  },
];

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

router.get("/", auth, async (req, res) => {
  try {
    const q = (req.query.q || "").trim();
    if (!q) return response.success(res, { results: [] });

    const user = await User.findById(req.userId).select("permissions").lean();
    if (!user) return response.fail(res, "用户不存在", 404);

    const perms = user.permissions || {};
    const safe = escapeRegex(q);

    const tasks = MODULES.filter((m) => perms[m.key] !== "hidden").map(
      async (m) => {
        const or = m.searchFields.map((f) => ({
          [f]: { $regex: safe, $options: "i" },
        }));
        try {
          const items = await m.model
            .find({ deleted: false, $or: or })
            .limit(5)
            .lean();
          return {
            module: m.key,
            label: m.label,
            icon: m.icon,
            route: m.route,
            items: items.map((doc) => ({
              _id: doc._id,
              title: doc[m.titleField] || "--",
              subtitle: doc[m.subField] || "",
              route: m.route,
            })),
          };
        } catch (_) {
          return null;
        }
      },
    );

    const results = (await Promise.all(tasks))
      .filter(Boolean)
      .filter((r) => r.items.length > 0);
    response.success(res, { results });
  } catch (err) {
    logger.error("Search error", { error: err.message });
    response.fail(res, "搜索失败");
  }
});

module.exports = router;
