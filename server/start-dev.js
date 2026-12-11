/**
 * Start script: launches in-memory MongoDB, seeds data, starts server.
 * Usage: node start-dev.js
 */
const { MongoMemoryServer } = require("mongodb-memory-server");
const path = require("path");
const bcrypt = require("bcryptjs");
const User = require("./src/models/User");
const Requirement = require("./src/models/Requirement");
const Customer = require("./src/models/Customer");
const Deployment = require("./src/models/Deployment");
const OpsCustomer = require("./src/models/OpsCustomer");
const Bank = require("./src/models/Bank"); // Partner model
const ErpIntegration = require("./src/models/ErpIntegration");
const ManualSection = require("./src/models/ManualSection");

// ── Branding config — change these to your own project branding ──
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

async function seed(mongoose) {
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

  // Requirements — generic business examples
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

  // Customers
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
          method: "Phone",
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

  // Deployments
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

  // Ops customers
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

  // Banks / Service Partners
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

  // Knowledge base seed — generic business knowledge
  await ManualSection.insertMany([
    {
      title: "What is InterAdmin?",
      content:
        "InterAdmin is a general-purpose internal management system template covering customer management, project tracking, inventory management, and more.\n\n### Core Modules\n- **Dashboard**: Real-time statistics and weekly calendar\n- **Customer Management**: Sales pipeline, follow-up tracking\n- **Project Management**: Deployment tracking from setup to operations\n- **Inventory**: Material tracking and borrowing\n- **ERP Integration**: External system integration management\n- **Knowledge Base**: Team documentation and FAQ",
      category: "Basics",
      order: 0,
      type: "knowledge",
    },
    {
      title: "Supported external integrations",
      content:
        "The system supports integration with various external platforms:\n\n| Platform | Status |\n|----------|--------|\n| SAP S/4HANA | Complete |\n| Yonyou U8+ | Complete |\n| Kingdee K/3 | In Progress |\n| Inspur | In Progress |\n| Oracle EBS | Planned |\n\nTo add new integrations, submit a request in the **ERP Development** module.",
      category: "Basics",
      order: 1,
      type: "knowledge",
    },
    {
      title: "Common service partners",
      content:
        "The system can connect to multiple external service partners including:\n\n- Partner Service A\n- Partner Service B\n- Partner Service C\n- Partner Service D\n- Partner Service E\n\nConfigure partner connections in the **Service Partners** module.",
      category: "Integrations",
      order: 0,
      type: "knowledge",
    },
    {
      title: "Partner integration application process",
      content:
        "### Application Steps\n1. Submit an integration application form to the partner\n2. Partner reviews and provides SDK and certificates\n3. Install the partner service client\n4. Configure communication parameters and run integration tests\n5. Switch to production after passing tests\n\n### Required Materials\n- Business license copy\n- Authorization letter\n- Admin account information form",
      category: "Integrations",
      order: 1,
      type: "knowledge",
    },
    {
      title: "Batch processing workflow",
      content:
        "### Process\n1. **User**: Generate batch processing files (Excel/CSV)\n2. **Upload**: Upload files via the platform client\n3. **Processing**: The system submits files to partner services\n4. **Result**: Results returned, viewable in the management console\n\n### Notes\n- File format must match partner specifications\n- Large batches require dual approval\n- Submit before 3:00 PM for same-day processing",
      category: "Workflows",
      order: 0,
      type: "knowledge",
    },
    {
      title: "Document reconciliation feature",
      content:
        "Document reconciliation automatically matches documents between systems.\n\n### Supported Document Types\n- Payment documents\n- Batch processing documents\n- Fund collection documents\n\n### Configuration\n- Configure document receiving path in each integration\n- Document format is typically PDF or XML\n- Supports batch retrieval by date range",
      category: "Workflows",
      order: 1,
      type: "knowledge",
    },
    {
      title: "Common client installation issues",
      content:
        '### Q: "Missing runtime environment" prompt during installation\nA: Install .NET Framework 4.0+ and Visual C++ runtime first.\n\n### Q: Browser still shows "not installed" after installation\nA: \n1. Check if browser has enabled the plugin runtime\n2. Try running the browser as administrator\n\n### Q: Windows 11 compatibility\nA: Some older plugin versions may not be compatible with Windows 11. Contact the partner for the latest version.',
      category: "FAQ",
      order: 0,
      type: "knowledge",
    },
    {
      title: "Connection failure troubleshooting",
      content:
        "### Steps\n1. **Check network**: Ping the partner server IP to verify reachability\n2. **Check certificate**: Verify digital certificate is not expired and properly imported\n3. **Check port**: Verify firewall has opened required ports\n4. **Check service**: Verify the integration service is running\n5. **Check logs**: Review client log files for detailed error information\n\n### Common Error Codes\n- `E001`: Certificate verification failed\n- `E002`: Communication timeout\n- `E003`: Insufficient permissions\n- `E004`: Duplicate transaction ID",
      category: "FAQ",
      order: 1,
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

async function start() {
  console.log("[setup] Starting in-memory MongoDB...");
  const mongod = await MongoMemoryServer.create({
    instance: { dbName: "interadmin" },
  });
  const uri = mongod.getUri();
  console.log("[setup] MongoDB URI:", uri);

  // Set env for remaining process
  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = "interadmin_dev_secret_change_me";
  process.env.PORT = "3000";
  process.env.CORS_ORIGIN = "*";
  process.env.DEFAULT_PASSWORD = "Admin@2026";

  // Connect mongoose and seed
  const mongoose = require("mongoose");
  await mongoose.connect(uri);
  console.log("[setup] Connected to MongoDB, seeding...");
  await seed(mongoose);
  await mongoose.disconnect();
  console.log("[setup] Seed complete, disconnecting mongoose...");

  // Start the real server (it will connect again)
  const { fork } = require("child_process");
  const server = fork(path.join(__dirname, "src", "app.js"), [], {
    env: { ...process.env },
    stdio: "inherit",
  });

  server.on("close", (code) => {
    console.log("[setup] Server exited, stopping MongoDB...");
    mongod.stop().then(() => process.exit(code));
  });

  process.on("SIGINT", () => {
    console.log("[setup] Shutting down...");
    server.kill();
  });
}

start().catch((err) => {
  console.error("[setup] Fatal:", err);
  process.exit(1);
});
