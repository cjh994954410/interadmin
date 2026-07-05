const mongoose = require("mongoose");

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    goLiveDate: { type: Date },
    status: { type: String },
  },
  { _id: false },
);

const apiSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    label: { type: String },
    status: {
      type: String,
      enum: ["done", "testing", "none"],
      default: "none",
    },
  },
  { _id: false },
);

const apiVersionSchema = new mongoose.Schema(
  {
    version: { type: String, required: true },
    date: { type: Date },
    changes: { type: String },
  },
  { _id: false },
);

const erpIntegrationSchema = new mongoose.Schema(
  {
    vendor: { type: String, required: true },
    version: { type: String },
    status: {
      type: String,
      enum: ["done", "progress", "blocked"],
      default: "progress",
    },
    owner: { type: String, default: "" },
    techNotes: { type: String },
    customers: [customerSchema],
    apis: [apiSchema],
    apiVersions: [apiVersionSchema],
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("ErpIntegration", erpIntegrationSchema);
