/**
 * Structured logger backed by pino.
 * Public API unchanged: { debug, info, warn, error }(message, meta).
 * Development: pino-pretty colored output. Production: JSON to stdout.
 */

const pino = require("pino");

const isProduction = process.env.NODE_ENV === "production";

const transport = isProduction
  ? undefined // JSON output for log aggregators
  : {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname",
      },
    };

const baseLogger = pino({
  level: process.env.LOG_LEVEL || "info",
  ...(transport ? { transport } : {}),
});

const logger = {
  debug(msg, meta) {
    baseLogger.debug(meta || {}, msg);
  },
  info(msg, meta) {
    baseLogger.info(meta || {}, msg);
  },
  warn(msg, meta) {
    baseLogger.warn(meta || {}, msg);
  },
  error(msg, meta) {
    baseLogger.error(meta || {}, msg);
  },
};

module.exports = logger;
