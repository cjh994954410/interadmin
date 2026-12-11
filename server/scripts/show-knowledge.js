const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  );
  const db = mongoose.connection.db;
  console.log("数据库:", db.databaseName, "@", mongoose.connection.host + ":" + mongoose.connection.port);

  // 集合信息（含 uuid -> 物理文件名）
  const infos = await db.listCollections({ name: "manualsections" }).toArray();
  const info = infos[0];
  console.log("\n集合名: manualsections");
  console.log("  类型:", info.type);
  console.log("  uuid:", info.info?.uuid);
  const dbPath = "D:\\MongoDB\\Server\\9.0\\data";
  const wtFile = path.join(dbPath, "collection-" + info.info?.uuid + ".wt");
  console.log("  物理文件:", wtFile);
  console.log("  文件存在:", fs.existsSync(wtFile));

  const indexes = await db.collection("manualsections").indexes();
  console.log("\n索引:", indexes.map((i) => JSON.stringify(i.key)).join(", "));

  const total = await db.collection("manualsections").countDocuments({});
  const kn = await db.collection("manualsections").countDocuments({ type: "knowledge" });
  const mn = await db.collection("manualsections").countDocuments({ type: "manual" });
  console.log("\n文档总数:", total, "| type=knowledge:", kn, "| type=manual:", mn);

  const docs = await db
    .collection("manualsections")
    .find({ type: "knowledge" })
    .sort({ category: 1, order: 1 })
    .toArray();

  console.log("\n===== type=knowledge 的全部文档 =====");
  docs.forEach((d, i) => {
    console.log(`\n[${i + 1}] _id=${d._id}`);
    console.log("    title    :", d.title);
    console.log("    category :", d.category);
    console.log("    order    :", d.order);
    console.log("    type     :", d.type);
    console.log("    images   :", JSON.stringify(d.images || []));
    console.log("    createdAt:", d.createdAt);
    const c = d.content || "";
    console.log("    content  :", c.length > 120 ? c.slice(0, 120) + ` ...(共${c.length}字)` : c || "(空)");
  });

  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
