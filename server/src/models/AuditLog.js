const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  userName: { type: String },
  module: { type: String, required: true },
  action: { type: String, required: true },
  detail: { type: String },
  ip: { type: String },
  createdAt: { type: Date, default: Date.now },
});

auditLogSchema.index({ module: 1, createdAt: -1 });
auditLogSchema.index({ userName: 1 });
auditLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 7776000, name: "createdAt_ttl" },
);

module.exports = mongoose.model("AuditLog", auditLogSchema);
