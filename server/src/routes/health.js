const express = require("express");
const mongoose = require("mongoose");
const response = require("../utils/response");
const logger = require("../logger");
const router = express.Router();

// GET /api/health — system health check
router.get("/", async (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  response.success(res, {
    status: dbState === 1 ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    database: dbStatus[dbState] || "unknown",
    memory: {
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + "MB",
      heapTotal:
        Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + "MB",
    },
    version: "1.0.0",
  });
});

module.exports = router;
