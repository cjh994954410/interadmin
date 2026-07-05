const mongoose = require("mongoose");

const statusHistorySchema = new mongoose.Schema(
  {
    from: { type: String, required: true },
    to: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const ledgerSchema = new mongoose.Schema(
  {
    content: { type: String, required: true },
    tags: [{ type: String }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const opsCustomerSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true },
    customerManager: String,
    branch: { type: String },
    isPaid: { type: Boolean, default: false },
    goLiveDate: String,
    status: {
      type: String,
      enum: ["normal", "warning", "abnormal"],
      default: "normal",
    },
    isActive: { type: Boolean, default: false },
    statusHistory: [statusHistorySchema],
    adminA: String,
    adminB: String,
    serviceConnections: [String],
    product: { type: String },
    erpSystems: [String],
    lastCheckDate: String,
    lastCheckBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    usageInfo: String,
    ledgers: [ledgerSchema],
    deleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

opsCustomerSchema.virtual("isOnePlusOne").get(function () {
  return (this.serviceConnections || []).length >= 2;
});

opsCustomerSchema.index({ deleted: 1, status: 1 });
opsCustomerSchema.index({ customerName: 1, deleted: 1 });
opsCustomerSchema.index({ deleted: 1, isActive: 1 });
opsCustomerSchema.index({ deleted: 1, isPaid: 1 });
opsCustomerSchema.index({ deleted: 1, goLiveDate: 1 });

module.exports = mongoose.model("OpsCustomer", opsCustomerSchema);
