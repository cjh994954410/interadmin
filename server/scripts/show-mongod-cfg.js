const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  );
  const db = mongoose.connection.db;
  const opts = await db.admin().command({ getCmdLineOpts: 1 });
  console.log("mongod 启动参数 argv:", JSON.stringify(opts.argv));
  console.log("解析后的配置 parsed:", JSON.stringify(opts.parsed, null, 2));

  const st = await db.admin().serverStatus();
  console.log("\n版本:", st.version);
  console.log("存储引擎:", st.storageEngine?.name);
  console.log("uptime(s):", Math.round(st.uptime));
  console.log("pid:", st.pid);
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
