const { test, expect } = require("@playwright/test");
const API = "http://localhost:3000";

let SHARED_TOKEN = null;
let SHARED_HEADERS = null;

test.beforeAll(async ({ request }) => {
  const r = await request.post(API + "/api/auth/login", {
    data: { username: "admin", password: "Admin@2026" },
  });
  const j = await r.json();
  SHARED_TOKEN = j.token;
  SHARED_HEADERS = {
    Authorization: `Bearer ${SHARED_TOKEN}`,
    "Content-Type": "application/json",
  };
});

test.describe("API Complete Test Suite", () => {
  test("1. Health Check", async ({ request }) => {
    const r = await request.get(API + "/api/health");
    expect(r.status()).toBe(200);
    const data = await r.json();
    expect(data.status).toBe("ok");
    expect(data.database).toBe("connected");
  });

  test("2. Pagination — all modules", async ({ request }) => {
    const modules = [
      "requirements",
      "customers",
      "deployments",
      "ops",
      "materials",
      "partners",
      "erp",
    ];
    for (const m of modules) {
      const r = await request.get(API + `/api/${m}?page=1&limit=3`, {
        headers: SHARED_HEADERS,
      });
      expect(r.status()).toBe(200);
      const d = await r.json();
      expect(d).toHaveProperty("data");
      expect(d).toHaveProperty("pagination");
    }
  });

  test("3. Search", async ({ request }) => {
    const r = await request.get(API + "/api/customers?search=Example Tech", {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
    const d = await r.json();
    expect(d.data.length).toBeGreaterThan(0);
  });

  test("4. Export — CSV format", async ({ request }) => {
    for (const m of ["customers", "deployments", "ops", "materials"]) {
      const r = await request.get(API + `/api/${m}/export`, {
        headers: SHARED_HEADERS,
      });
      expect(r.status()).toBe(200);
      const text = await r.text();
      expect(text).toContain(",");
    }
  });

  test("5. CRUD — all modules", async ({ request }) => {
    let r;

    r = await request.post(API + "/api/requirements", {
      data: { title: "FINAL", system: "InterAdmin", priority: "P2" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);
    const rid = (await r.json())._id;
    r = await request.put(API + `/api/requirements/${rid}`, {
      data: { status: "following" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
    r = await request.put(API + `/api/requirements/${rid}/delete`, {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);

    r = await request.post(API + "/api/customers", {
      data: { name: "FINAL-CUST" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);
    const cid = (await r.json())._id;
    r = await request.put(API + `/api/customers/${cid}`, {
      data: { stage: "negotiation" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
    r = await request.put(API + `/api/customers/${cid}/delete`, {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);

    r = await request.post(API + "/api/deployments", {
      data: { customerName: "FINAL-DEP" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);
    const did = (await r.json())._id;
    r = await request.post(API + `/api/deployments/${did}/go-live`, {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
    r = await request.post(API + `/api/deployments/${did}/go-live`, {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(400); // duplicate prevention

    r = await request.post(API + "/api/ops", {
      data: { customerName: "FINAL-OPS" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);
    const oid = (await r.json())._id;
    r = await request.post(API + `/api/ops/${oid}/ledger`, {
      data: { content: "E2E台账", tags: ["check"] },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);

    r = await request.post(API + "/api/materials", {
      data: { code: "FINAL-" + Date.now(), name: "FINAL物料" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);
    const mid = (await r.json())._id;
    r = await request.post(API + `/api/materials/${mid}/borrow`, {
      data: { customerName: "Example Tech", reason: "E2E测试" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
    r = await request.post(API + `/api/materials/${mid}/return`, {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);

    r = await request.post(API + "/api/partners", {
      data: { name: "FINAL-BANK" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);

    r = await request.post(API + "/api/erp", {
      data: { vendor: "FINAL-ERP" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);
  });

  test("6. Batch operations", async ({ request }) => {
    const r1 = await request.post(API + "/api/customers", {
      data: { name: "BATCH-1" },
      headers: SHARED_HEADERS,
    });
    const r2 = await request.post(API + "/api/customers", {
      data: { name: "BATCH-2" },
      headers: SHARED_HEADERS,
    });
    const ids = [(await r1.json())._id, (await r2.json())._id];
    const r = await request.post(API + "/api/customers/batch", {
      data: { ids, action: "delete" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
  });

  test("7. Recycle bin", async ({ request }) => {
    const create = await request.post(API + "/api/customers", {
      data: { name: "RECYCLE-TEST" },
      headers: SHARED_HEADERS,
    });
    const cid = (await create.json())._id;
    await request.put(API + `/api/customers/${cid}/delete`, {
      headers: SHARED_HEADERS,
    });

    let r = await request.get(API + "/api/recycle/customers", {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);

    r = await request.put(API + `/api/recycle/customers/${cid}/restore`, {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
  });

  test("8. System config", async ({ request }) => {
    let r = await request.get(API + "/api/config", { headers: SHARED_HEADERS });
    expect(r.status()).toBe(200);
    const cfg = await r.json();
    expect(cfg).toHaveProperty("pageSize");

    r = await request.put(API + "/api/config", {
      data: { pageSize: 30 },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
  });

  test("9. Calendar CRUD", async ({ request }) => {
    let r = await request.post(API + "/api/calendar", {
      data: {
        date: "2026-06-15",
        period: "AM",
        type: "营销",
        label: "E2E日程",
      },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(201);
    const eid = (await r.json())._id;
    r = await request.put(API + `/api/calendar/${eid}`, {
      data: { label: "E2E-UPDATED" },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
    r = await request.delete(API + `/api/calendar/${eid}`, {
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
  });

  test("10. Dict CRUD", async ({ request }) => {
    let r = await request.get(API + "/api/dict", { headers: SHARED_HEADERS });
    expect(r.status()).toBe(200);
    const dict = await r.json();
    expect(dict.branches).toBeTruthy();

    r = await request.put(API + "/api/dict", {
      data: {
        branches: ["总部"],
        systems: dict.systems,
        products: dict.products,
        banks: dict.banks,
        erp_vendors: dict.erp_vendors,
      },
      headers: SHARED_HEADERS,
    });
    expect(r.status()).toBe(200);
  });

  test("11. Permission — view-only blocked", async ({ request }) => {
    await request.post(API + "/api/users", {
      data: {
        name: "只读",
        username: "readonly2",
        branch: "总部",
        permissions: {
          requirements: "view",
          customers: "hidden",
          dashboard: "view",
          deployments: "hidden",
          ops: "hidden",
          materials: "hidden",
          banks: "hidden",
          erp: "hidden",
          admin: "hidden",
        },
      },
      headers: SHARED_HEADERS,
    });
    const login = await request.post(API + "/api/auth/login", {
      data: { username: "readonly2", password: "Admin@2026" },
    });
    const viewToken = (await login.json()).token;

    const r = await request.post(API + "/api/requirements", {
      data: { title: "should fail", system: "InterAdmin" },
      headers: {
        Authorization: `Bearer ${viewToken}`,
        "Content-Type": "application/json",
      },
    });
    expect(r.status()).toBe(403);
  });

  test("12. Account lockout", async ({ request }) => {
    test.setTimeout(30000);
    for (let i = 0; i < 5; i++) {
      await request.post(API + "/api/auth/login", {
        data: { username: "member", password: "wrong" },
      });
    }
    const r = await request.post(API + "/api/auth/login", {
      data: { username: "member", password: "Admin@2026" },
    });
    const code = r.status();
    expect(code === 423 || code === 429).toBeTruthy();
  });
});
