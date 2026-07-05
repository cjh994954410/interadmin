/**
 * Dashboard statistics — monthly trends, distributions
 */
const express = require("express");
const { auth } = require("../middleware/auth");
const OpsCustomer = require("../models/OpsCustomer");
const Customer = require("../models/Customer");
const Deployment = require("../models/Deployment");
const Requirement = require("../models/Requirement");
const logger = require("../logger");
const response = require("../utils/response");
const { getOrSet } = require("../services/cacheService");
const router = express.Router();

// GET /api/stats/monthly — monthly go-live trends (supports optional year param)
router.get("/monthly", auth, async (req, res) => {
  try {
    const year = req.query.year;

    if (year) {
      // ── Single year mode: 12 months ──
      const labels = [];
      for (let m = 1; m <= 12; m++) {
        labels.push(`${year}-${String(m).padStart(2, "0")}`);
      }

      const yearStart = new Date(`${year}-01-01`);
      const yearEnd = new Date(`${parseInt(year) + 1}-01-01`);

      const [opsAgg, depAgg, crmAgg] = await Promise.all([
        OpsCustomer.aggregate([
          {
            $match: {
              deleted: false,
              goLiveDate: { $type: "string", $ne: "", $regex: `^${year}-` },
            },
          },
          { $project: { ym: { $substr: ["$goLiveDate", 0, 7] } } },
          { $group: { _id: "$ym", count: { $sum: 1 } } },
        ]),
        Deployment.aggregate([
          {
            $match: {
              deleted: false,
              createdAt: { $gte: yearStart, $lt: yearEnd },
            },
          },
          {
            $project: {
              ym: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            },
          },
          { $group: { _id: "$ym", count: { $sum: 1 } } },
        ]),
        Customer.aggregate([
          { $match: { deleted: false } },
          {
            $project: {
              ym: {
                $cond: [
                  { $ne: ["$firstContactDate", undefined] },
                  { $substr: ["$firstContactDate", 0, 7] },
                  { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                ],
              },
            },
          },
          {
            $match: { ym: { $gte: `${year}-01`, $lte: `${year}-12` } },
          },
          { $group: { _id: "$ym", count: { $sum: 1 } } },
        ]),
      ]);

      const toMap = (agg) => {
        const m = {};
        agg.forEach((r) => {
          m[r._id] = r.count;
        });
        return m;
      };
      const opsMap = toMap(opsAgg),
        depMap = toMap(depAgg),
        crmMap = toMap(crmAgg);

      const opsData = labels.map((k) => opsMap[k] || 0);
      const depData = labels.map((k) => depMap[k] || 0);
      const crmData = labels.map((k) => crmMap[k] || 0);

      return res.setHeader("Cache-Control", "public, max-age=15");
      response.success(res, {
        labels,
        ops: opsData,
        deployments: depData,
        customers: crmData,
      });
    }

    // ── Near-3-year mode: last N months (default 36) ──
    const months = parseInt(req.query.months) || 36;
    const now = new Date();
    const labels = [];
    const monthStarts = [];

    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      labels.push(`${y}-${month}`);
      monthStarts.push(d);
    }

    const rangeStart = monthStarts[0];
    const rangeEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    // 3 aggregation pipelines — one per collection — group by YYYY-MM
    const [opsAgg, depAgg, crmAgg] = await Promise.all([
      OpsCustomer.aggregate([
        {
          $match: { deleted: false, goLiveDate: { $type: "string", $ne: "" } },
        },
        { $project: { ym: { $substr: ["$goLiveDate", 0, 7] } } },
        { $match: { ym: { $gte: labels[0] } } },
        { $group: { _id: "$ym", count: { $sum: 1 } } },
      ]),
      Deployment.aggregate([
        {
          $match: {
            deleted: false,
            createdAt: { $gte: rangeStart, $lt: rangeEnd },
          },
        },
        {
          $project: {
            ym: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          },
        },
        { $group: { _id: "$ym", count: { $sum: 1 } } },
      ]),
      Customer.aggregate([
        { $match: { deleted: false } },
        {
          $project: {
            ym: {
              $cond: [
                { $ne: ["$firstContactDate", undefined] },
                { $substr: ["$firstContactDate", 0, 7] },
                { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
              ],
            },
          },
        },
        { $match: { ym: { $gte: labels[0] } } },
        { $group: { _id: "$ym", count: { $sum: 1 } } },
      ]),
    ]);

    // Map aggregations to label-aligned arrays
    const toMap = (agg) => {
      const m = {};
      agg.forEach((r) => {
        m[r._id] = r.count;
      });
      return m;
    };
    const opsMap = toMap(opsAgg),
      depMap = toMap(depAgg),
      crmMap = toMap(crmAgg);

    const opsData = labels.map((k) => opsMap[k] || 0);
    const depData = labels.map((k) => depMap[k] || 0);
    const crmData = labels.map((k) => crmMap[k] || 0);

    res.setHeader("Cache-Control", "public, max-age=15");
    response.success(res, {
      labels,
      ops: opsData,
      deployments: depData,
      customers: crmData,
    });
  } catch (err) {
    logger.error("获取月度统计失败", { error: err.message });
    response.fail(res, "获取统计失败");
  }
});

// GET /api/stats/summary — summary counts for dashboard cards
router.get("/summary", auth, async (req, res) => {
  try {
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // $facet aggregation — 4 pipelines instead of 24 countDocuments
    const [opsR, depR, crmR, reqR] = await Promise.all([
      OpsCustomer.aggregate([
        { $match: { deleted: false } },
        {
          $facet: {
            total: [{ $count: "c" }],
            normal: [{ $match: { status: "normal" } }, { $count: "c" }],
            warning: [{ $match: { status: "warning" } }, { $count: "c" }],
            abnormal: [{ $match: { status: "abnormal" } }, { $count: "c" }],
            active: [{ $match: { isActive: true } }, { $count: "c" }],
            onePlusOne: [
              { $match: { "serviceConnections.1": { $exists: true } } },
              { $count: "c" },
            ],
            erp: [
              { $match: { "erpSystems.0": { $exists: true } } },
              { $count: "c" },
            ],
            paid: [{ $match: { isPaid: true } }, { $count: "c" }],
            free: [{ $match: { isPaid: false } }, { $count: "c" }],
          },
        },
      ]),
      Deployment.aggregate([
        { $match: { deleted: false } },
        {
          $facet: {
            preparing: [{ $match: { status: "preparing" } }, { $count: "c" }],
            deploying: [{ $match: { status: "deploying" } }, { $count: "c" }],
            testing: [{ $match: { status: "testing" } }, { $count: "c" }],
            blocked: [{ $match: { blocked: true } }, { $count: "c" }],
          },
        },
      ]),
      Customer.aggregate([
        { $match: { deleted: false } },
        {
          $facet: {
            total: [{ $count: "c" }],
            contact: [{ $match: { stage: "contact" } }, { $count: "c" }],
            negotiation: [
              { $match: { stage: "negotiation" } },
              { $count: "c" },
            ],
            deployed: [{ $match: { stage: "deployed" } }, { $count: "c" }],
            failed: [{ $match: { stage: "failed" } }, { $count: "c" }],
            newThisMonth: [
              { $match: { createdAt: { $gte: thisMonth } } },
              { $count: "c" },
            ],
          },
        },
      ]),
      Requirement.aggregate([
        { $match: { deleted: false } },
        {
          $facet: {
            total: [{ $count: "c" }],
            draft: [{ $match: { status: "draft" } }, { $count: "c" }],
            submitted: [{ $match: { status: "submitted" } }, { $count: "c" }],
            following: [{ $match: { status: "following" } }, { $count: "c" }],
            blocked: [{ $match: { flags: "blocked" } }, { $count: "c" }],
          },
        },
      ]),
    ]);
    var cnt = function (a) {
      return a && a[0] ? a[0].c : 0;
    };
    var opsTotal = cnt(opsR[0].total),
      opsNormal = cnt(opsR[0].normal),
      opsWarning = cnt(opsR[0].warning),
      opsAbnormal = cnt(opsR[0].abnormal);
    var opsActive = cnt(opsR[0].active),
      ops1p1 = cnt(opsR[0].onePlusOne),
      opsERP = cnt(opsR[0].erp),
      opsPaid = cnt(opsR[0].paid),
      opsFree = cnt(opsR[0].free);
    var depPreparing = cnt(depR[0].preparing),
      depDeploying = cnt(depR[0].deploying),
      depTesting = cnt(depR[0].testing),
      depBlocked = cnt(depR[0].blocked);
    var crmTotal = cnt(crmR[0].total),
      crmContact = cnt(crmR[0].contact),
      crmNegotiation = cnt(crmR[0].negotiation);
    var crmDeployed = cnt(crmR[0].deployed),
      crmFailed = cnt(crmR[0].failed),
      newThisMonth = cnt(crmR[0].newThisMonth);
    var reqTotal = cnt(reqR[0].total),
      reqDraft = cnt(reqR[0].draft),
      reqSubmitted = cnt(reqR[0].submitted),
      reqFollowing = cnt(reqR[0].following),
      reqBlocked = cnt(reqR[0].blocked);

    res.setHeader("Cache-Control", "public, max-age=15");
    response.success(res, {
      ops: {
        total: opsTotal,
        normal: opsNormal,
        warning: opsWarning,
        abnormal: opsAbnormal,
        active: opsActive,
        onePlusOne: ops1p1,
        hasERP: opsERP,
        paid: opsPaid,
        free: opsFree,
      },
      deployments: {
        preparing: depPreparing,
        deploying: depDeploying,
        testing: depTesting,
        blocked: depBlocked,
      },
      customers: {
        total: crmTotal,
        contact: crmContact,
        negotiation: crmNegotiation,
        deployed: crmDeployed,
        failed: crmFailed,
      },
      requirements: {
        total: reqTotal,
        draft: reqDraft,
        submitted: reqSubmitted,
        following: reqFollowing,
        blocked: reqBlocked,
      },
      newThisMonth,
    });
  } catch (err) {
    logger.error("获取总览统计失败", { error: err.message });
    response.fail(res, "获取统计失败");
  }
});

// GET /api/stats/ops-summary — ops customer counts (supports optional year filter)
router.get("/ops-summary", auth, async (req, res) => {
  try {
    const year = req.query.year;
    const match = { deleted: false };

    if (year) {
      // goLiveDate is a String like "2025-06-15" — string comparison works for ISO dates
      match.goLiveDate = {
        $type: "string",
        $ne: "",
        $lte: `${year}-12-31`,
      };
    }

    const [
      opsTotal,
      opsActive,
      opsPaid,
      opsFree,
      ops1p1,
      opsERP,
      opsNormal,
      opsWarning,
      opsAbnormal,
    ] = await Promise.all([
      OpsCustomer.countDocuments(match),
      OpsCustomer.countDocuments({ ...match, isActive: true }),
      OpsCustomer.countDocuments({ ...match, isPaid: true }),
      OpsCustomer.countDocuments({ ...match, isPaid: false }),
      OpsCustomer.countDocuments({
        ...match,
        "serviceConnections.1": { $exists: true },
      }),
      OpsCustomer.countDocuments({
        ...match,
        "erpSystems.0": { $exists: true },
      }),
      OpsCustomer.countDocuments({ ...match, status: "normal" }),
      OpsCustomer.countDocuments({ ...match, status: "warning" }),
      OpsCustomer.countDocuments({ ...match, status: "abnormal" }),
    ]);

    res.setHeader("Cache-Control", "public, max-age=15");
    response.success(res, {
      total: opsTotal,
      active: opsActive,
      paid: opsPaid,
      free: opsFree,
      onePlusOne: ops1p1,
      hasERP: opsERP,
      normal: opsNormal,
      warning: opsWarning,
      abnormal: opsAbnormal,
    });
  } catch (err) {
    logger.error("获取运维统计失败", { error: err.message });
    response.fail(res, "获取运维统计失败");
  }
});

module.exports = router;
