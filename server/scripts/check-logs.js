const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  );
  const colls = await mongoose.connection.db.listCollections().toArray();
  console.log("集合:", colls.map((c) => c.name).join(", "));

  const coll = mongoose.connection.db.collection("auditlogs");
  const recent = await coll
    .find({ module: { $in: ["users", "auth"] } })
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();
  console.log("\n最近 users/auth 审计日志（新→旧）:");
  recent.forEach((l) => {
    console.log(
      `${new Date(l.createdAt).toISOString()} | ${l.module}/${l.action} | ${l.detail || ""} | by ${l.userName || l.userId || "?"} @${l.ip || ""}`,
    );
  });

  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
