const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
    size: { type: Number },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const borrowRecordSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true },
    contactName: { type: String },
    reason: { type: String },
    borrowedAt: { type: Date, required: true },
    expectedReturn: { type: Date },
    returnedAt: { type: Date },
    borrowedBy: { type: String },
  },
  { _id: false },
);

const materialSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String },
    accountInfo: { type: String },
    secretInfo: { type: String },
    description: { type: String },
    status: {
      type: String,
      enum: ["available", "inuse", "expired"],
      default: "available",
    },
    attachments: [attachmentSchema],
    borrowRecords: [borrowRecordSchema],
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

materialSchema.index({ deleted: 1, status: 1 });
materialSchema.index({ code: 1, deleted: 1 });

module.exports = mongoose.model("Material", materialSchema);
