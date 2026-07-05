const mongoose = require("mongoose");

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

const statusHistorySchema = new mongoose.Schema(
  {
    from: { type: String },
    to: { type: String },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const requirementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    system: { type: String, required: true },
    customer: { type: String, default: "--" },
    priority: { type: String, enum: ["P0", "P1", "P2"], default: "P2" },
    status: {
      type: String,
      enum: ["draft", "submitted", "following", "testing", "released"],
      default: "draft",
    },
    flags: [{ type: String, enum: ["blocked", "lagging"] }],
    description: { type: String, default: "" },
    screenshots: [String],
    ledgers: [ledgerSchema],
    statusHistory: [statusHistorySchema],
    dueDate: { type: Date },
    submitDate: { type: Date },
    submitter: { type: String, default: "" },
    follower: { type: String, default: "" },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reporter: { type: String, default: "总部" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

requirementSchema.index({ deleted: 1, status: 1 });
requirementSchema.index({ deleted: 1, createdAt: -1 });
requirementSchema.index({ deleted: 1, flags: 1 });

module.exports = mongoose.model("Requirement", requirementSchema);
