/**
 * Seed script: connects to the local MongoDB (mongodb://localhost:27017/interadmin)
 * and initializes data ONLY if the User collection is empty.
 * Usage: node scripts/seed.js
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const User = require("../src/models/User");
const Requirement = require("../src/models/Requirement");
const Customer = require("../src/models/Customer");
const Deployment = require("../src/models/Deployment");
const OpsCustomer = require("../src/models/OpsCustomer");
const Bank = require("../src/models/Bank");
const ErpIntegration = require("../src/models/ErpIntegration");
const ManualSection = require("../src/models/ManualSection");

const BRAND = {
  systemName: "InterAdmin",
  appTitle: "InterAdmin Management",
  module: "InterAdmin Platform",
  customerNames: [
    "Example Tech Co., Ltd.",
    "Cloud Solutions Inc.",
    "Digital First Corp.",
    "Metro Innovations",
  ],
  salesPeople: ["张三", "李四"],
  adminName: "张三",
  adminUsername: "admin",
  memberName: "李四",
  memberUsername: "member",
  branches: ["总部", "北京分公司"],
};

async function seed() {
  const existing = await User.countDocuments({});
  const force = process.argv.includes("--force");
  if (existing > 0 && !force) {
    console.log(
      `[seed] User collection already has ${existing} users, skipping seed.`,
    );
    return;
  }
  if (existing > 0 && force) {
    console.log("[seed] --force: clearing existing data and re-seeding...");
  }

  // Clear existing
  await Promise.all([
    User.deleteMany({}),
    Requirement.deleteMany({}),
    Customer.deleteMany({}),
    Deployment.deleteMany({}),
    OpsCustomer.deleteMany({}),
    Bank.deleteMany({}),
    ErpIntegration.deleteMany({}),
    ManualSection.deleteMany({}),
  ]);

  const admin = await User.create({
    name: BRAND.adminName,
    username: BRAND.adminUsername,
    password: "Admin@2026",
    branch: BRAND.branches[0],
    status: "active",
    permissions: {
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
    },
  });
  const member1 = await User.create({
    name: BRAND.memberName,
    username: BRAND.memberUsername,
    password: "Admin@2026",
    branch: BRAND.branches[0],
    status: "active",
    permissions: {
      dashboard: "view",
      requirements: "edit",
      customers: "view",
      deployments: "edit",
      ops: "view",
      materials: "view",
      banks: "view",
      erp: "edit",
      admin: "hidden",
      knowledge: "view",
      manual: "view",
    },
  });

  const reqs = [
    {
      title: "Batch processing limit optimization",
      system: BRAND.systemName,
      customer: BRAND.customerNames[0],
      priority: "P1",
      status: "submitted",
      assignee: admin._id,
      createdBy: admin._id,
    },
    {
      title: "Payment gateway integration",
      system: BRAND.systemName,
      customer: BRAND.customerNames[1],
      priority: "P1",
      status: "submitted",
      assignee: member1._id,
      createdBy: admin._id,
    },
    {
      title: "Dashboard widget position adjustment",
      system: BRAND.systemName,
      priority: "P2",
      status: "draft",
      createdBy: admin._id,
    },
    {
      title: "Todo item hover highlight interaction fix",
      system: BRAND.systemName,
      priority: "P2",
      status: "following",
      flags: ["blocked"],
      assignee: member1._id,
      createdBy: admin._id,
    },
  ];
  for (const r of reqs) await Requirement.create(r);

  const custs = [
    {
      name: BRAND.customerNames[0],
      branch: BRAND.branches[0],
      isPaid: true,
      stage: "deployed",
      salesPerson: BRAND.salesPeople[0],
      firstContactDate: "2025-01-01",
      followUps: [
        {
          date: "2026-06-08",
          method: "电话",
          summary: "Requirements assessment",
          nextStep: "Submit requirements",
          nextStepDate: "2026-06-15",
          createdBy: admin._id,
        },
      ],
    },
    {
      name: BRAND.customerNames[1],
      branch: BRAND.branches[0],
      stage: "contact",
      salesPerson: BRAND.salesPeople[0],
      firstContactDate: "2026-06-08",
    },
    {
      name: BRAND.customerNames[2],
      branch: BRAND.branches[0],
      stage: "negotiation",
      salesPerson: BRAND.salesPeople[0],
      firstContactDate: "2026-05-20",
    },
    {
      name: BRAND.customerNames[3],
      branch: BRAND.branches[0],
      stage: "failed",
      failReason: "Client has existing in-house system",
      salesPerson: BRAND.salesPeople[1],
      firstContactDate: "2026-01-01",
    },
  ];
  for (const c of custs) await Customer.create(c);

  await Deployment.create({
    customerName: BRAND.customerNames[0],
    customerManager: BRAND.salesPeople[0],
    branch: BRAND.branches[0],
    isPaid: true,
    product: BRAND.module + " Platform",
    status: "preparing",
    deployer: member1._id,
    tasks: [
      { name: "system_deploy", label: "System Deployment", done: true },
      { name: "integration_setup", label: "Integration Setup", done: true },
      { name: "training", label: "Training" },
    ],
  });

  const ops = [
    {
      customerName: BRAND.customerNames[0],
      branch: BRAND.branches[0],
      isPaid: true,
      goLiveDate: "2025-03",
      status: "normal",
      adminA: "王会计",
      serviceConnections: ["Partner Service A", "Partner Service B"],
      lastCheckDate: "2026-06-10",
      lastCheckBy: admin._id,
      ledgers: [
        { content: "Monthly inspection OK.", tags: ["check"], createdBy: admin._id },
      ],
    },
    {
      customerName: BRAND.customerNames[1],
      branch: BRAND.branches[1],
      isPaid: true,
      goLiveDate: "2026-01",
      status: "warning",
      serviceConnections: ["Partner Service A"],
      lastCheckDate: "2026-06-09",
      lastCheckBy: member1._id,
    },
  ];
  for (const o of ops) await OpsCustomer.create(o);

  await Bank.create({
    name: "Partner Service A",
    icon: "#e74c3c",
    accessCount: 12,
    procedure: [
      { step: 1, content: "Apply for API access" },
      { step: 2, content: "Get client SDK and credentials" },
      { step: 3, content: "Integration testing" },
    ],
    launchPath: "Test 2-3 days --> Production 1 day",
    problems: ["Certificate renewal required"],
  });

  await ManualSection.insertMany([
    {
      title: "What is InterAdmin?",
      content:
        "InterAdmin is a general-purpose internal management system template covering customer management, project tracking, inventory management, and more.\n\n### Core Modules\n- **Dashboard**: Real-time statistics and weekly calendar\n- **Customer Management**: Sales pipeline, follow-up tracking\n- **Project Management**: Deployment tracking from setup to operations\n- **Inventory**: Material tracking and borrowing\n- **ERP Integration**: External system integration management\n- **Knowledge Base**: Team documentation and FAQ",
      category: "Basics",
      order: 0,
      type: "knowledge",
    },
  ]);

  await ErpIntegration.create({
    vendor: "SAP S/4HANA",
    version: "2023 SP02",
    status: "done",
    owner: member1._id,
    customers: [
      { name: BRAND.customerNames[0], goLiveDate: "2025-06", status: "normal" },
    ],
    apis: [
      { name: "balanceQuery", label: "Balance Query", status: "done" },
      { name: "paymentSubmit", label: "Payment Submit", status: "testing" },
    ],
  });

  console.log("[seed] Database seeded successfully");
}

async function main() {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/interadmin";
  console.log("[seed] Connecting to", uri, "...");
  await mongoose.connect(uri);
  await seed();
  await mongoose.disconnect();
  console.log("[seed] Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error("[seed] Fatal:", err);
  process.exit(1);
});
