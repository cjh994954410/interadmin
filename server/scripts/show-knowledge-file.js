const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  );
  const db = mongoose.connection.db;
  const stats = await db.command({ collStats: "manualsections" });
  console.log("ns:", stats.ns);
  console.log("documents:", stats.count);
  console.log("storageSize(bytes):", stats.storageSize);
  console.log("wiredTiger.uri:", stats.wiredTiger?.uri);
  console.log("wiredTiger 创建时间:", stats.wiredTiger?.creationString ? "(略)" : "-");

  const uri = stats.wiredTiger?.uri || "";
  const ident = uri.replace(/^statistics:/, "");
  const dbPath = "D:\\MongoDB\\Server\\9.0\\data";
  const candidates = [
    path.join(dbPath, "collection-" + ident + ".wt"),
    path.join(dbPath, "collection-" + ident.replace(/^collection-/, "") + ".wt"),
  ];
  candidates.forEach((f) => {
    console.log("检查:", f, "=>", fs.existsSync(f) ? "存在" : "不存在");
  });

  // 顺便统计各集合 → 物理文件
  const colls = await db.listCollections().toArray();
  const catalog = await db.command({ collStats: colls[0].name });
  console.log("\n提示：WiredTiger 的 uri 前缀 statistics: 后面的 ident 才对应磁盘上的 .wt 文件名");

  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
