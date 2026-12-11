const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../src/models/User");
(async () => {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin",
  );
  const users = await User.find({})
    .select("username status permissions failedLogins lockedUntil")
    .lean();
  console.log(JSON.stringify(users, null, 2));
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
