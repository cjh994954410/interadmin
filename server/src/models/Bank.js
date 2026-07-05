const mongoose = require("mongoose");

const procedureStepSchema = new mongoose.Schema(
  {
    step: { type: Number, required: true },
    content: { type: String, required: true },
  },
  { _id: false },
);

const bankSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    icon: { type: String },
    accessCount: { type: Number, default: 0 },
    procedure: [procedureStepSchema],
    launchPath: { type: String },
    problems: [{ type: String }],
    relatedMaterials: [{ type: String }],
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Bank", bankSchema);
