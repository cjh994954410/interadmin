/**
 * Route auto-tracking for demo snapshots
 * Runs once at server startup, then every Monday 09:00
 */
const { exec } = require("child_process");
const fs = require("fs");
const path = require("path");
const logger = require("./logger");

const DEMO_URL = "https://example.com/static/js/app.js";
const SNAPSHOT_DIR = path.join(__dirname, "..", "scripts", "demo-snapshots");
const PREV_FILE = path.join(SNAPSHOT_DIR, "routes-prev.txt");
const CHANGELOG = path.join(SNAPSHOT_DIR, "CHANGELOG.md");

const pendingChanges = [];

function fetchRoutes() {
  return new Promise(function (resolve, reject) {
    exec(
      'curl -s "' + DEMO_URL + '"',
      { timeout: 15000, maxBuffer: 5 * 1024 * 1024 },
      function (err, stdout) {
        if (err) return reject(err);
        var matches = (stdout || "").match(/path\s*:\s*"\/[^"]*"/g) || [];
        var routes = [
          ...new Set(
            matches.map(function (m) {
              return m.replace(/path\s*:\s*"/, "").replace(/"$/, "");
            }),
          ),
        ].sort();
        resolve(routes);
      },
    );
  });
}

function checkAndSnapshot() {
  if (!fs.existsSync(SNAPSHOT_DIR)) {
    fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
  }

  fetchRoutes()
    .then(function (routes) {
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);

      fs.writeFileSync(
        path.join(SNAPSHOT_DIR, "routes-" + dateStr + ".txt"),
        routes.join("\n"),
      );

      if (!fs.existsSync(PREV_FILE)) {
        fs.writeFileSync(PREV_FILE, routes.join("\n"));
        logger.info("Demo tracker: baseline saved", { total: routes.length });
        return;
      }

      const prevSet = new Set(
        fs.readFileSync(PREV_FILE, "utf-8").split("\n").filter(Boolean),
      );
      const added = routes.filter(function (r) {
        return !prevSet.has(r);
      });
      const removed = Array.from(prevSet).filter(function (r) {
        return !routes.includes(r);
      });

      if (added.length === 0 && removed.length === 0) {
        logger.info("Demo tracker: no changes", { total: routes.length });
        return;
      }

      logger.info("Demo tracker: changes detected", {
        added: added.length,
        removed: removed.length,
        total: routes.length,
      });

      if (added.length > 0) {
        pendingChanges.push("InterAdmin Demo: " + added.length + " new pages");
      }
      if (removed.length > 0) {
        pendingChanges.push("InterAdmin Demo: " + removed.length + " pages removed");
      }

      const logLines = [
        "## " + dateStr,
        "",
        "| 类型 | 数量 |",
        "|---|---|",
        "| 新增 | " + added.length + " |",
        "| 移除 | " + removed.length + " |",
        "| 总计 | " + routes.length + " |",
        "",
      ];
      if (added.length > 0) {
        logLines.push("### 新增");
        logLines.push("```");
        added.slice(0, 30).forEach(function (r) {
          logLines.push(r);
        });
        if (added.length > 30)
          logLines.push("... 等共 " + added.length + " 条");
        logLines.push("```\n");
      }
      if (removed.length > 0) {
        logLines.push("### 移除");
        logLines.push("```");
        removed.slice(0, 30).forEach(function (r) {
          logLines.push(r);
        });
        if (removed.length > 30)
          logLines.push("... 等共 " + removed.length + " 条");
        logLines.push("```\n");
      }
      fs.appendFileSync(CHANGELOG, logLines.join("\n"));
      fs.writeFileSync(PREV_FILE, routes.join("\n"));
    })
    .catch(function (err) {
      logger.warn("Demo tracker: fetch failed", { error: err.message });
    });
}

function getPendingChanges() {
  return pendingChanges.slice();
}
function clearPendingChanges() {
  pendingChanges.length = 0;
}

// Run on import
checkAndSnapshot();

// Schedule every Monday 09:00
function scheduleWeekly() {
  const now = new Date();
  const nextMonday = new Date(now);
  nextMonday.setDate(now.getDate() + ((1 + 7 - now.getDay()) % 7 || 7));
  nextMonday.setHours(9, 0, 0, 0);
  const msUntil = nextMonday - now;
  setTimeout(function () {
    checkAndSnapshot();
    setInterval(checkAndSnapshot, 7 * 24 * 60 * 60 * 1000);
  }, msUntil);
  logger.info(
    "Demo tracker: next check at " +
      nextMonday.toISOString().slice(0, 10) +
      " 09:00",
  );
}
scheduleWeekly();

module.exports = { getPendingChanges, clearPendingChanges, checkAndSnapshot };
