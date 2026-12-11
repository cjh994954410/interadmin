const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    branch: { type: String, required: true },
    status: { type: String, enum: ["active", "disabled"], default: "active" },
    avatar: { type: String, default: "" },
    permissions: {
      dashboard: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
      requirements: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
      customers: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
      deployments: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
      ops: { type: String, enum: ["hidden", "view", "edit"], default: "view" },
      materials: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
      banks: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
      erp: { type: String, enum: ["hidden", "view", "edit"], default: "view" },
      admin: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "hidden",
      },
      report: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "hidden",
      },
      knowledge: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
      manual: {
        type: String,
        enum: ["hidden", "view", "edit"],
        default: "view",
      },
    },
    lastLoginAt: Date,
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    passwordChangedAt: { type: Date, default: Date.now },
    passwordHistory: [{ type: String }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

userSchema.pre("save", async function (next) {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 10);
  }
  next();
});

userSchema.methods.comparePassword = function (pwd) {
  return bcrypt.compare(pwd, this.password);
};

module.exports = mongoose.model("User", userSchema);
