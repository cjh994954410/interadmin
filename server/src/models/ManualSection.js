const mongoose = require("mongoose");

const manualSectionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    content: { type: String, default: "" },
    category: { type: String, default: "通用" },
    order: { type: Number, default: 0 },
    images: [String],
    type: { type: String, enum: ["manual", "knowledge"], default: "manual" },
  },
  { timestamps: true },
);

manualSectionSchema.index({ type: 1, category: 1, order: 1 });

module.exports = mongoose.model("ManualSection", manualSectionSchema);
