const mongoose = require("mongoose");

const dictSchema = new mongoose.Schema(
  {
    name: { type: String, default: "main" },
    branches: [String],
    systems: [String],
    products: [String],
    banks: [String],
    erpVendors: [String],
    apiFunctions: [String],
  },
  { timestamps: true },
);

module.exports = mongoose.model("Dict", dictSchema);
