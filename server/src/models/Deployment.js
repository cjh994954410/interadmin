const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    label: { type: String, required: true },
    done: { type: Boolean, default: false },
    doneAt: { type: Date },
    optional: { type: Boolean, default: false },
  },
  { _id: false },
);

const deploymentSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer" },
    customerName: { type: String, required: true },
    customerManager: { type: String },
    branch: { type: String },
    isPaid: { type: Boolean, default: false },
    product: { type: String },
    status: {
      type: String,
      enum: ["preparing", "deploying", "testing", "live"],
      default: "preparing",
    },
    deployer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    deployerName: [String],
    systemInfo: { type: String },
    contactName: { type: String },
    contactPhone: { type: String },
    estimatedGoLive: { type: Date },
    tasks: [taskSchema],
    blocked: { type: Boolean, default: false },
    blockReason: { type: String },
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

deploymentSchema.index({ deleted: 1, status: 1 });
deploymentSchema.index({ deleted: 1, blocked: 1 });
deploymentSchema.index({ deleted: 1, createdAt: -1 });

module.exports = mongoose.model("Deployment", deploymentSchema);
