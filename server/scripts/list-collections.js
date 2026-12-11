const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  );
  const db = mongoose.connection.db;
  const colls = await db.listCollections().toArray();
  const names = colls.map((c) => c.name).sort();

  console.log("数据库:", db.databaseName);
  console.log("集合总数:", names.length, "\n");

  for (const name of names) {
    const count = await db.collection(name).countDocuments({});
    const sample = await db.collection(name).findOne({});
    const fields = sample ? Object.keys(sample) : [];
    console.log(`【${name}】文档数=${count}`);
    console.log(`    字段: ${fields.join(", ")}`);
    if (sample) {
      const brief = {};
      for (const f of fields) {
        if (["_id", "createdAt", "updatedAt", "__v"].includes(f)) continue;
        let v = sample[f];
        if (v && typeof v === "object") v = JSON.stringify(v).slice(0, 60);
        else if (typeof v === "string") v = v.slice(0, 40);
        brief[f] = v;
      }
      console.log(`    样例: ${JSON.stringify(brief).slice(0, 300)}`);
    }
    console.log("");
  }

  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
