const mongoose = require("mongoose");

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    manager: String,
    managerPhone: String,
    branch: String,
    firstContactDate: String,
    salesPerson: String,
    isPaid: { type: Boolean, default: false },
    estimatedMarketingDate: String,
    otherPartners: [String],
    systemInfo: String,
    notes: String,
    stage: {
      type: String,
      enum: [
        "lead",
        "contact",
        "proposal",
        "negotiation",
        "deployed",
        "failed",
      ],
      default: "lead",
    },
    failReason: String,
    transferredToDeploy: { type: Boolean, default: false },
    followUps: [
      {
        date: String,
        method: { type: String, enum: ["电话", "上门", "微信"] },
        summary: String,
        nextStep: String,
        nextStepDate: String,
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        createdByName: { type: String, default: "" },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

customerSchema.index({ deleted: 1, stage: 1 });
customerSchema.index({ deleted: 1, createdAt: -1 });
customerSchema.index({ deleted: 1, firstContactDate: 1 });

module.exports = mongoose.model("Customer", customerSchema);
