/**
 * Zod 输入验证中间件
 *
 * 用法:
 *   const { z } = require("zod");
 *   const { validate } = require("../middleware/validate");
 *
 *   const createSchema = z.object({ name: z.string().min(1) });
 *   router.post("/", auth, validate(createSchema), handler);
 */

const { ZodError } = require("zod");
const logger = require("../logger");

function validate(schema) {
  return (req, res, next) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        logger.warn("Validation failed", {
          path: req.originalUrl,
          errors: err.errors.map((e) => ({
            path: e.path.join("."),
            message: e.message,
          })),
        });
        return res.status(400).json({
          message: "输入验证失败",
          errors: err.errors.map((e) => ({
            field: e.path.join("."),
            reason: e.message,
          })),
        });
      }
      next(err);
    }
  };
}

module.exports = { validate };
