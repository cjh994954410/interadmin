const { test, expect } = require("@playwright/test");
const API = "http://localhost:3000";
const BASE = "http://localhost:5173";

let token, headers;

test.beforeAll(async ({ request }) => {
  const r = await request.post(API + "/api/auth/login", {
    data: { username: "admin", password: "Admin@2026" },
  });
  const j = await r.json();
  token = j.token;
  headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
});

async function login(page) {
  await page.goto(BASE + "/login");
  await page.waitForLoadState("networkidle");
  await page.fill('input[placeholder="用户名"]', "admin");
  await page.fill('input[placeholder="密码"]', "Admin@2026");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/");
  await page.waitForTimeout(800);
}
function navL(label) {
  return `.nav-item:has-text("${label}")`;
}

test.describe("E2E Complete Test", () => {
  // === API TESTS ===
  test("1. [API] CRUD all 7 modules", async ({ request: req }) => {
    let r, id;

    r = await req.post(API + "/api/requirements", {
      data: { title: "E2E", system: "InterAdmin" },
      headers,
    });
    expect(r.status()).toBe(201);
    id = (await r.json())._id;
    r = await req.put(API + `/api/requirements/${id}`, {
      data: { status: "following" },
      headers,
    });
    expect(r.status()).toBe(200);
    r = await req.put(API + `/api/requirements/${id}/delete`, { headers });
    expect(r.status()).toBe(200);

    r = await req.post(API + "/api/customers", {
      data: { name: "E2E" },
      headers,
    });
    expect(r.status()).toBe(201);
    id = (await r.json())._id;
    r = await req.put(API + `/api/customers/${id}`, {
      data: { stage: "negotiation" },
      headers,
    });
    expect(r.status()).toBe(200);
    r = await req.put(API + `/api/customers/${id}/delete`, { headers });
    expect(r.status()).toBe(200);

    r = await req.post(API + "/api/deployments", {
      data: { customerName: "E2E" },
      headers,
    });
    expect(r.status()).toBe(201);
    id = (await r.json())._id;
    r = await req.post(API + `/api/deployments/${id}/go-live`, { headers });
    expect(r.status()).toBe(200);
    r = await req.post(API + `/api/deployments/${id}/go-live`, { headers });
    expect(r.status()).toBe(400);

    r = await req.post(API + "/api/ops", {
      data: { customerName: "E2E", isActive: true },
      headers,
    });
    expect(r.status()).toBe(201);
    id = (await r.json())._id;
    r = await req.post(API + `/api/ops/${id}/ledger`, {
      data: { content: "E2E台账", tags: ["check"] },
      headers,
    });
    expect(r.status()).toBe(200);
    r = await req.put(API + `/api/ops/${id}`, {
      data: { status: "warning" },
      headers,
    });
    expect(r.status()).toBe(200);
    r = await req.put(API + `/api/ops/${id}/delete`, { headers });
    expect(r.status()).toBe(200);

    r = await req.post(API + "/api/materials", {
      data: { code: "E2E-" + Date.now(), name: "E2E", type: "InterAdmin" },
      headers,
    });
    expect(r.status()).toBe(201);
    id = (await r.json())._id;
    r = await req.post(API + `/api/materials/${id}/borrow`, {
      data: { customerName: "Example Tech", reason: "E2E" },
      headers,
    });
    expect(r.status()).toBe(200);
    r = await req.post(API + `/api/materials/${id}/return`, { headers });
    expect(r.status()).toBe(200);
    r = await req.put(API + `/api/materials/${id}/delete`, { headers });
    expect(r.status()).toBe(200);

    r = await req.post(API + "/api/partners", { data: { name: "E2E" }, headers });
    expect(r.status()).toBe(201);
    id = (await r.json())._id;
    r = await req.put(API + `/api/partners/${id}/delete`, { headers });
    expect(r.status()).toBe(200);

    r = await req.post(API + "/api/erp", { data: { vendor: "E2E" }, headers });
    expect(r.status()).toBe(201);
    id = (await r.json())._id;
    r = await req.put(API + `/api/erp/${id}/delete`, { headers });
    expect(r.status()).toBe(200);
  });

  test("2. [API] Export, Dict, Config, Health, Calendar", async ({
    request: req,
  }) => {
    for (const m of ["customers", "deployments", "ops", "materials"]) {
      expect(
        (await req.get(API + `/api/${m}/export`, { headers })).status(),
      ).toBe(200);
    }
    expect((await req.get(API + "/api/dict", { headers })).status()).toBe(200);
    expect((await req.get(API + "/api/config", { headers })).status()).toBe(
      200,
    );
    expect((await req.get(API + "/api/health")).status()).toBe(200);
    const r = await req.post(API + "/api/calendar", {
      data: { date: "2026-06-15", period: "AM", type: "营销", label: "E2E" },
      headers,
    });
    expect(r.status()).toBe(201);
    expect(
      (
        await req.delete(API + `/api/calendar/${(await r.json())._id}`, {
          headers,
        })
      ).status(),
    ).toBe(200);
  });

  test("3. [API] Permission — view-only blocked", async ({ request: req }) => {
    await req.post(API + "/api/users", {
      data: {
        name: "只读",
        username: "e2ero4",
        branch: "深圳",
        permissions: {
          requirements: "view",
          customers: "hidden",
          dashboard: "view",
        },
      },
      headers,
    });
    const vt = (
      await (
        await req.post(API + "/api/auth/login", {
          data: { username: "e2ero4", password: "Admin@2026" },
        })
      ).json()
    ).token;
    const h = {
      Authorization: `Bearer ${vt}`,
      "Content-Type": "application/json",
    };
    expect(
      (
        await req.post(API + "/api/requirements", {
          data: { title: "x" },
          headers: h,
        })
      ).status(),
    ).toBe(403);
  });

  test("4. [API] Recycle bin + Batch", async ({ request: req }) => {
    const r = await req.post(API + "/api/customers", {
      data: { name: "RECYCLE" },
      headers,
    });
    const id = (await r.json())._id;
    await req.put(API + `/api/customers/${id}/delete`, { headers });
    expect(
      (await req.get(API + "/api/recycle/customers", { headers })).status(),
    ).toBe(200);
    expect(
      (
        await req.put(API + `/api/recycle/customers/${id}/restore`, { headers })
      ).status(),
    ).toBe(200);
    // Batch
    const r1 = await req.post(API + "/api/customers", {
      data: { name: "B1" },
      headers,
    });
    const r2 = await req.post(API + "/api/customers", {
      data: { name: "B2" },
      headers,
    });
    expect(
      (
        await req.post(API + "/api/customers/batch", {
          data: {
            ids: [(await r1.json())._id, (await r2.json())._id],
            action: "delete",
          },
          headers,
        })
      ).status(),
    ).toBe(200);
  });

  // === UI TESTS ===
  test("5. [UI] Login → Dashboard", async ({ page }) => {
    await login(page);
    await expect(
      page.locator(".dashboard, .ant-statistic, .topbar-stats").first(),
    ).toBeVisible({ timeout: 8000 });
  });

  test("6. [UI] All sidebar pages load", async ({ page }) => {
    await login(page);
    for (const p of [
      "需求管理",
      "客户营销",
      "部署跟踪",
      "存量管理",
      "测试物料",
      "服务对接",
      "ERP开发",
      "系统管理",
      "部署使用手册",
      "常见知识库",
    ]) {
      await page.click(navL(p));
      await page.waitForTimeout(400);
      await expect(
        page.locator(".ant-layout-content, .content").first(),
      ).toBeVisible({ timeout: 3000 });
    }
  });

  test("7. [UI] Profile page", async ({ page }) => {
    await login(page);
    await page.goto(BASE + "/profile");
    await page.waitForTimeout(800);
    await expect(page.locator(".info-grid, .perm-grid").first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("8. [UI] Requirements create modal opens", async ({ page }) => {
    await login(page);
    await page.click(navL("需求管理"));
    await page.waitForTimeout(800);
    await page.click('button:has-text("新建需求")');
    await page.waitForSelector(".ant-modal-content", { timeout: 3000 });
    await expect(page.locator(".ant-modal-content")).toBeVisible();
    await page.click(".ant-modal-close");
  });

  test("9. [UI] Customers create modal opens", async ({ page }) => {
    await login(page);
    await page.click(navL("客户营销"));
    await page.waitForTimeout(800);
    await page.click('button:has-text("新建客户")');
    await page.waitForSelector(".ant-modal-content", { timeout: 3000 });
    await expect(page.locator(".ant-modal-content")).toBeVisible();
    await page.click(".ant-modal-close");
  });

  test("10. [UI] Ops create modal opens", async ({ page }) => {
    await login(page);
    await page.click(navL("存量管理"));
    await page.waitForTimeout(800);
    await page.click('button:has-text("新增客户")');
    await page.waitForSelector(".ant-modal-content", { timeout: 3000 });
    await expect(page.locator(".ant-modal-content")).toBeVisible();
    await page.click(".ant-modal-close");
  });
});
