const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

(async () => {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin";
  console.log("连接串 MONGODB_URI :", uri);
  await mongoose.connect(uri);

  const db = mongoose.connection.db;
  console.log("数据库名          :", db.databaseName);
  console.log("服务器地址        :", mongoose.connection.host + ":" + mongoose.connection.port);

  const doc = await db.collection("users").findOne({ username: "admin" });
  console.log("\n集合 users 中 username=admin 的文档（permissions 部分）：");
  console.log(JSON.stringify({ _id: doc._id, username: doc.username, permissions: doc.permissions }, null, 2));

  const last = await db
    .collection("auditlogs")
    .find({ module: "users" })
    .sort({ createdAt: -1 })
    .limit(2)
    .toArray();
  console.log("\n集合 auditlogs 中最近的权限修改记录：");
  last.forEach((l) =>
    console.log(
      `  ${new Date(l.createdAt).toISOString()} | ${l.action} | ${l.detail} | by ${l.userName} @${l.ip}`,
    ),
  );

  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
