/**
 * Centralized server configuration.
 * All magic values sourced from environment variables with sensible defaults.
 */

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  mongodbUri:
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  get jwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret)
      throw new Error(
        "FATAL: JWT_SECRET environment variable is required. Server cannot start without it.",
      );
    if (secret === "interadmin_default_secret_change_me")
      throw new Error(
        "FATAL: JWT_SECRET is still the default insecure value. Generate a new one with: node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"",
      );
    return secret;
  },
  jwtExpiresIn: "7d",

  // Default password for newly created users
  get defaultPassword() {
    const pw = process.env.DEFAULT_PASSWORD;
    if (!pw)
      throw new Error(
        "FATAL: DEFAULT_PASSWORD environment variable is required for user creation.",
      );
    return pw;
  },

  // Password policy
  passwordMinLength: 8,

  // CORS — comma-separated list of allowed origins (localhost + 127.0.0.1 both work)
  corsOrigins: (
    process.env.CORS_ORIGIN ||
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  // Upload limits
  uploadFileSizeLimit: 50 * 1024 * 1024, // 50MB
  jsonBodyLimit: "10mb",

  // Pagination defaults
  defaultPageSize: 20,
  maxPageSize: 100,

  // MongoDB connection retry
  mongoMaxRetries: 5,
  mongoRetryDelayMs: 5000,
};
