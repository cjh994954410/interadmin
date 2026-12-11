require("dotenv").config({
  path: require("path").join(__dirname, "..", ".env"),
});

// Sentry error monitoring (opt-in — set SENTRY_DSN env var to activate)
if (process.env.SENTRY_DSN) {
  const Sentry = require("@sentry/node");
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    tracesSampleRate: 0.1,
  });
}

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const cookieParser = require("cookie-parser");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const config = require("./config");
const logger = require("./logger");

const app = express();

// Trust reverse proxy — use X-Forwarded-For for real client IP
// Set to 1 if behind a single nginx; increase if multiple proxies
app.set("trust proxy", 1);

// Response compression — reduces JSON payload by 60-80%
app.use(compression());

// Cookie parser — required for httpOnly JWT cookies
app.use(cookieParser());

// Global rate limiter — per real client IP (via X-Forwarded-For)
// If all users share one proxy IP without X-Forwarded-For header,
// increase the max or set RATE_LIMIT_MAX env var to a higher value
const rateLimitMax = parseInt(process.env.RATE_LIMIT_MAX, 10) || 500;
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "请求过于频繁，请稍后重试" },
});
app.use(globalLimiter);

// CSRF protection — verify Origin/Referer on state-changing requests
app.use((req, res, next) => {
  if (["POST", "PUT", "DELETE", "PATCH"].includes(req.method)) {
    const origin = req.get("Origin") || req.get("Referer");
    if (origin) {
      // Allow if origin matches any configured CORS origin
      const allowed = config.corsOrigins.some(
        (o) => o === "*" || origin.startsWith(o),
      );
      if (!allowed) {
        logger.warn("CSRF check failed", {
          origin,
          method: req.method,
          url: req.url,
        });
        return res.status(403).json({ message: "请求来源不合法" });
      }
    }
    // No Origin/Referer header → could be server-to-server or curl; allow in dev
  }
  next();
});

// Security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains",
  );
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://api.deepseek.com; frame-src 'self';",
  );
  next();
});

// CORS — restrict to configured origin in production
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (same-origin, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: config.jsonBodyLimit }));

// 上传目录静态服务：非图片文件强制下载，避免 html/svg 等被同源执行
const uploadStaticOptions = {
  setHeaders(res, filePath) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!/\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(filePath)) {
      res.setHeader("Content-Disposition", "attachment");
    }
  },
};
app.use(
  "/uploads",
  express.static(path.join(__dirname, "..", "uploads"), uploadStaticOptions),
);

// MongoDB connection with retry
let retries = 0;

function connectMongo() {
  mongoose.set("strictQuery", true);
  mongoose
    .connect(config.mongodbUri)
    .then(() => logger.info("MongoDB connected"))
    .catch((err) => {
      logger.error("MongoDB connection error", {
        error: err.message,
        retry: retries + 1,
      });
      retries++;
      if (retries < config.mongoMaxRetries) {
        logger.info(`Retrying in ${config.mongoRetryDelayMs / 1000}s...`);
        setTimeout(connectMongo, config.mongoRetryDelayMs);
      } else {
        logger.error("MongoDB max retries reached, exiting");
        process.exit(1);
      }
    });
}

connectMongo();

// Sentry request tracing (if configured)
if (process.env.SENTRY_DSN) {
  const Sentry = require("@sentry/node");
  app.use(Sentry.Handlers.requestHandler());
  app.use(Sentry.Handlers.tracingHandler());
}

// API routes — MUST be before static files
app.use("/api/auth", require("./routes/auth"));
app.use("/api/search", require("./routes/search"));

app.use("/api/users", require("./routes/users"));
app.use("/api/requirements", require("./routes/requirements"));
app.use("/api/customers", require("./routes/customers"));
app.use("/api/deployments", require("./routes/deployments"));
app.use("/api/ops", require("./routes/ops"));
app.use("/api/materials", require("./routes/materials"));
app.use("/api/partners", require("./routes/partners"));
app.use("/api/erp", require("./routes/erp"));
app.use("/api/logs", require("./routes/logs"));
app.use("/api/dict", require("./routes/dict"));
app.use("/api/calendar", require("./routes/calendar"));
app.use("/api/health", require("./routes/health"));
app.use("/api/stats", require("./routes/stats"));
app.use("/api/report", require("./routes/report"));
app.use("/api/chat", require("./routes/chat"));
require("./demo-tracker");
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/config", require("./routes/config"));
app.use("/api/recycle", require("./routes/recycle"));
app.use("/api/manual", require("./routes/manual"));

// Serve uploads（与上方同源目录，复用同一安全响应头策略）
app.use(
  "/uploads",
  express.static(
    path.join(__dirname, "..", "public", "uploads"),
    uploadStaticOptions,
  ),
);

// Global error handler (MUST be after all routes)
// Sentry error handler (if configured)
if (process.env.SENTRY_DSN) {
  const Sentry = require("@sentry/node");
  app.use(Sentry.Handlers.errorHandler());
}

app.use((err, req, res, next) => {
  logger.error("Unhandled error", {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
  });
  res.status(500).json({ message: "服务器内部错误" });
});

// Serve frontend — AFTER API routes
app.use(express.static(path.join(__dirname, "..", "..", "client", "dist")));
app.get("*", (req, res) => {
  res.sendFile(
    path.join(__dirname, "..", "..", "client", "dist", "index.html"),
  );
});

const server = app.listen(config.port, () => {
  logger.info(`Server running on port ${config.port}`);
});

// Graceful shutdown
function shutdown(signal) {
  logger.info(`${signal} received, shutting down gracefully...`);
  server.close(() => {
    mongoose.connection.close(false).then(() => {
      mongoose.set("strictQuery", true);
      logger.info("MongoDB connection closed");
      process.exit(0);
    });
  });
  // Force exit after 10s
  setTimeout(() => {
    logger.warn("Forced shutdown after timeout");
    process.exit(1);
  }, 10000);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
