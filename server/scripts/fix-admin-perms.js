const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../src/models/User");

const adminPermissions = {
  dashboard: "edit",
  requirements: "edit",
  customers: "edit",
  deployments: "edit",
  ops: "edit",
  materials: "edit",
  banks: "edit",
  erp: "edit",
  admin: "edit",
  report: "edit",
  knowledge: "edit",
  manual: "edit",
};

(async () => {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  );
  const admin = await User.findOne({ username: "admin" });
  if (!admin) {
    console.error("未找到 admin 用户");
    process.exit(1);
  }
  console.log("修复前权限：", JSON.stringify(admin.permissions));
  admin.permissions = adminPermissions;
  await admin.save();
  console.log("修复后权限：", JSON.stringify(admin.permissions));
  console.log("admin 权限已重置为全 edit");
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
