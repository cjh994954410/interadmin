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
    // 业务知识库「分类」下拉可选项（如：对公 / 个贷）
    knowledgeCategories: {
      type: [String],
      default: ["对公", "个贷", "营运", "普惠"],
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Dict", dictSchema);
