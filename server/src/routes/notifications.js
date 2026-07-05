const express = require("express");
const fs = require("fs");
const path = require("path");
const { auth } = require("../middleware/auth");
const demo = require("../demo-tracker");
const logger = require("../logger");
const Customer = require("../models/Customer");
const Deployment = require("../models/Deployment");
const OpsCustomer = require("../models/OpsCustomer");
const Material = require("../models/Material");
const response = require("../utils/response");
const router = express.Router();

// Read update notices once at startup — edit server/updates.json and restart to refresh
let updateNotices = [];
try {
  const updatesPath = path.join(__dirname, "..", "..", "updates.json");
  if (fs.existsSync(updatesPath)) {
    updateNotices = JSON.parse(fs.readFileSync(updatesPath, "utf-8"));
  }
} catch (_) {
  // Silently ignore — update notices are optional
}

// GET /api/notifications — pending alerts for current user
router.get("/", auth, async (req, res) => {
  try {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const in3days = new Date(now.getTime() + 3 * 86400000)
      .toISOString()
      .slice(0, 10);
    const countRes = await Promise.allSettled([
      // Followup reminders — nextStepDate is in the past
      Customer.countDocuments({
        deleted: false,
        "followUps.nextStepDate": { $lte: today, $ne: "" },
      }),
      // Deployments blocked
      Deployment.countDocuments({ deleted: false, blocked: true }),
      // Ops abnormal/warning
      OpsCustomer.countDocuments({
        deleted: false,
        status: { $in: ["abnormal", "warning"] },
      }),
      // Materials overdue (inuse + expectedReturn < today)
      Material.countDocuments({ deleted: false, status: "inuse" }),
      // Upcoming followups (next 3 days)
      Customer.countDocuments({
        deleted: false,
        "followUps.nextStepDate": { $gte: today, $lte: in3days },
      }),
    ]);

    const [
      overdueFollowups,
      blockedDeps,
      abnormalOps,
      inuseMats,
      upcomingFollowups,
    ] = countRes.map((r) => (r.status === "fulfilled" ? r.value : 0));

    const items = [];
    if (overdueFollowups > 0)
      items.push({
        type: "warning",
        msg: `${overdueFollowups} 条跟进记录已逾期`,
        link: "/customers",
      });
    if (blockedDeps > 0)
      items.push({
        type: "error",
        msg: `${blockedDeps} 个部署项目受阻`,
        link: "/deployments",
      });
    if (abnormalOps > 0)
      items.push({
        type: "error",
        msg: `${abnormalOps} 个运维客户状态异常`,
        link: "/ops",
      });
    if (upcomingFollowups > 0)
      items.push({
        type: "info",
        msg: `近3天有 ${upcomingFollowups} 条跟进待处理`,
        link: "/customers",
      });

    // Prepend latest system update notice (only the most recent entry)
    const latest = updateNotices[0];
    const notices = latest
      ? [
          {
            type: "notice",
            msg: `📢 更新 ${latest.date}：${latest.content}`,
            link: "",
          },
        ]
      : [];
    // Include demo change alerts
    const demoChanges = demo.getPendingChanges();
    demoChanges.forEach(function (msg) {
      items.push({ type: "info", msg: msg, link: "" });
    });

    const allItems = [...notices, ...items];

    response.success(res, { total: allItems.length, items: allItems });
  } catch (err) {
    logger.error("获取通知失败", { error: err.message });
    response.fail(res, "获取通知失败");
  }
});

module.exports = router;
