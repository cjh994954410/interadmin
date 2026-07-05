const express = require("express");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const CalendarEvent = require("../models/CalendarEvent");
const logger = require("../logger");
const response = require("../utils/response");

const router = express.Router();

// GET /api/calendar - list all events
router.get("/", auth, async (req, res) => {
  try {
    const events = await CalendarEvent.find().sort({ date: 1 });
    response.success(res, events);
  } catch (err) {
    logger.error("获取日程失败", { error: err.message });
    response.fail(res, "获取日程失败");
  }
});

// POST /api/calendar - create event
router.post(
  "/",
  auth,
  requirePermission("dashboard", "edit"),
  async (req, res) => {
    try {
      const { date, period, type, person, label, customer } = req.body;
      const event = new CalendarEvent({
        date,
        period,
        type,
        person,
        label,
        customer,
        createdBy: req.userId,
      });
      await event.save();
      await logAction(
        req.userId,
        "calendar",
        "create",
        `创建日程: ${event.label}`,
        req.ip,
      );
      response.created(res, event);
    } catch (err) {
      logger.error("创建日程失败", { error: err.message });
      response.fail(res, "创建日程失败");
    }
  },
);

// PUT /api/calendar/:id - update event
router.put(
  "/:id",
  auth,
  requirePermission("dashboard", "edit"),
  async (req, res) => {
    try {
      const { date, period, type, person, label, customer } = req.body;
      const update = {};
      if (date !== undefined) update.date = date;
      if (period !== undefined) update.period = period;
      if (type !== undefined) update.type = type;
      if (person !== undefined) update.person = person;
      if (label !== undefined) update.label = label;
      if (customer !== undefined) update.customer = customer;
      const event = await CalendarEvent.findByIdAndUpdate(
        req.params.id,
        update,
        { new: true },
      );
      if (!event) return response.fail(res, "日程不存在", 404);
      await logAction(
        req.userId,
        "calendar",
        "update",
        `更新日程: ${event.label}`,
        req.ip,
      );
      response.success(res, event);
    } catch (err) {
      logger.error("更新日程失败", { error: err.message });
      response.fail(res, "更新日程失败");
    }
  },
);

// DELETE /api/calendar/:id - delete event
router.delete(
  "/:id",
  auth,
  requirePermission("dashboard", "edit"),
  async (req, res) => {
    try {
      const event = await CalendarEvent.findByIdAndDelete(req.params.id);
      if (!event) return response.fail(res, "日程不存在", 404);
      await logAction(
        req.userId,
        "calendar",
        "delete",
        `删除日程: ${event.label}`,
        req.ip,
      );
      response.success(res, { message: "已删除" });
    } catch (err) {
      logger.error("删除日程失败", { error: err.message });
      response.fail(res, "删除日程失败");
    }
  },
);

module.exports = router;
