const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const Dict = require("../models/Dict");
const logger = require("../logger");
const response = require("../utils/response");

const router = express.Router();

const defaults = {
  branches: [
    "总部",
    "北京分公司",
    "上海分公司",
    "广州分公司",
    "成都分公司",
  ],
  systems: ["InterAdmin", "Payment System", "ERM Platform"],
  products: ["InterAdmin Platform", "ERM Standard", "ERM Premium", "ERM Basic"],
  // 注意：模型中字段名为 banks，对外（前端）以 partners 暴露
  banks: [
    "Service Partner A",
    "Service Partner B",
    "Service Partner C",
    "Service Partner D",
    "Service Partner E",
    "Service Partner F",
    "Service Partner G",
    "Service Partner H",
    "Service Partner I",
    "Service Partner J",
  ],
  erpVendors: [
    "SAP S/4HANA",
    "用友 NC Cloud",
    "金蝶云星空",
    "浪潮 GS Cloud",
    "Oracle Fusion",
    "用友 U8+",
  ],
  apiFunctions: [
    "余额查询",
    "交易明细查询",
    "支付指令提交",
    "电子回单获取",
    "代发工资",
    "资金归集",
  ],
  knowledgeCategories: ["对公", "个贷", "营运", "普惠"],
};

// GET /api/dict
router.get("/", auth, async (req, res) => {
  try {
    let dict = await Dict.findOne({ name: "main" });
    if (!dict) {
      dict = new Dict({ ...defaults, name: "main" });
      await dict.save();
    }
    response.success(res, {
      branches: dict.branches,
      systems: dict.systems,
      products: dict.products,
      // 模型字段是 banks，前端一直用 partners，这里统一兼容
      partners: dict.banks || [],
      banks: dict.banks || [],
      erpVendors: dict.erpVendors,
      apiFunctions: dict.apiFunctions || [],
      knowledgeCategories:
        dict.knowledgeCategories && dict.knowledgeCategories.length
          ? dict.knowledgeCategories
          : defaults.knowledgeCategories,
    });
  } catch (err) {
    logger.error("获取字典失败", { error: err.message });
    response.fail(res, "获取失败");
  }
});

// PUT /api/dict — admin edit only
router.put("/", auth, requirePermission("admin", "edit"), async (req, res) => {
  try {
    const dict = await Dict.findOneAndUpdate(
      { name: "main" },
      {
        $set: {
          branches: req.body.branches,
          systems: req.body.systems,
          products: req.body.products,
          banks: req.body.banks || req.body.partners || [],
          erpVendors: req.body.erpVendors || req.body.erp_vendors || [],
          apiFunctions: req.body.apiFunctions || req.body.api_functions || [],
          knowledgeCategories:
            req.body.knowledgeCategories || req.body.knowledge_categories || [],
        },
      },
      { upsert: true, new: true },
    );
    await logAction(req.userId, "dict", "update", "更新数据字典", req.ip);
    response.success(res, {
      message: "已更新",
      data: {
        branches: dict.branches,
        systems: dict.systems,
        products: dict.products,
        partners: dict.banks || [],
        banks: dict.banks || [],
        erpVendors: dict.erpVendors,
        apiFunctions: dict.apiFunctions || [],
        knowledgeCategories: dict.knowledgeCategories || [],
      },
    });
  } catch (err) {
    logger.error("更新字典失败", { error: err.message });
    response.fail(res, "更新失败");
  }
});

module.exports = router;
