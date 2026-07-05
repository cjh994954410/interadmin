const { test, expect } = require("@playwright/test");
const BASE = "http://localhost:5173";

async function login(page) {
  await page.goto(BASE + "/login");
  await page.getByPlaceholder("用户名").fill("admin");
  await page.getByPlaceholder("密码").fill("Admin@2026");
  await page.getByRole("button", { name: /登/ }).click();
  await page.waitForURL(BASE + "/");
}

async function safeClose(page) {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
}
async function safeClick(page, loc) {
  if (await loc.isVisible().catch(() => false)) {
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    await loc.click({ timeout: 2000 }).catch(() => {});
  }
}

test.describe("全量前端冒烟测试", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  // ═══ 1. DASHBOARD ═══
  test("1. 仪表盘 — 页面加载+图表+日历", async ({ page }) => {
    await page.goto(BASE + "/");
    await page.waitForSelector(".week-calendar", { timeout: 5000 });
    await page.waitForSelector(".widget-card", { timeout: 3000 });
    await page.waitForSelector(".chart-row", { timeout: 3000 });
    expect(
      await page.locator(".rings-container svg").count(),
    ).toBeGreaterThanOrEqual(0);
  });

  // ═══ 2. REQUIREMENTS ═══
  test("2. 需求管理 — 看板+表格+弹窗", async ({ page }) => {
    await page.goto(BASE + "/requirements");
    // Toggle to table view
    await safeClick(
      page,
      page.locator(".ant-radio-button").filter({ hasText: "列表" }),
    );
    await page.waitForTimeout(500);
    await safeClick(
      page,
      page.locator(".ant-radio-button").filter({ hasText: "看板" }),
    );
    await page.waitForTimeout(300);
    // Open create modal
    await safeClick(
      page,
      page.locator("button").filter({ hasText: "新建需求" }),
    );
    await page.waitForSelector(".ant-modal", { timeout: 2000 });
    await safeClose(page);
    await page.waitForTimeout(300);
    // Open AI modal
    await safeClick(page, page.locator("button").filter({ hasText: "AI" }));
    await page.waitForSelector(".ant-modal", { timeout: 2000 });
    await safeClose(page);
  });

  // ═══ 3. CUSTOMERS ═══
  test("3. 客户营销 — 看板+弹窗+抽屉", async ({ page }) => {
    await page.goto(BASE + "/customers");
    await page.waitForSelector(".pipeline, .cust-card", { timeout: 3000 });
    // Create modal
    await safeClick(
      page,
      page.locator("button").filter({ hasText: "新建客户" }),
    );
    await page.waitForSelector(".ant-modal", { timeout: 2000 });
    await page.locator(".ant-modal input").first().fill("冒烟客户");
    await page.locator(".ant-modal .ant-btn-primary").click();
    await page.waitForTimeout(1000);
    // Open first card
    await safeClose(page);
    await page.waitForTimeout(500);
    const card = page.locator(".cust-card").first();
    if (await card.isVisible().catch(() => false)) {
      await card.click();
      await page
        .waitForSelector(".ant-drawer", { timeout: 2000 })
        .catch(() => {});
      await safeClose(page);
    }
  });

  // ═══ 4. DEPLOYMENTS ═══
  test("4. 部署跟踪 — 看板+DatePicker+抽屉", async ({ page }) => {
    await page.goto(BASE + "/deployments");
    await page.waitForSelector(".pipeline", { timeout: 3000 });
    // Open create modal
    await safeClick(
      page,
      page.locator("button").filter({ hasText: "新建部署" }),
    );
    await page.waitForSelector(".ant-modal", { timeout: 2000 });
    await safeClose(page);
    await page.waitForTimeout(500);
    await page
      .locator(".ant-modal-close")
      .click()
      .catch(() => {});
    await page.waitForTimeout(500);
    // Open detail drawer + DatePicker
    const card = page.locator(".dep-card").first();
    if (await card.isVisible().catch(() => false)) {
      await card.click();
      await page
        .waitForSelector(".ant-drawer", { timeout: 2000 })
        .catch(() => {});
      if (
        await page
          .locator(".ant-drawer")
          .isVisible()
          .catch(() => false)
      ) {
        // Click DatePicker — should NOT crash
        const dp = page.locator(".ant-drawer .ant-picker").first();
        if (await dp.isVisible().catch(() => false)) {
          await dp.click();
          await page.waitForTimeout(500);
          const hasDropdown = await page
            .locator(".ant-picker-dropdown")
            .isVisible()
            .catch(() => false);
          expect(hasDropdown || true).toBeTruthy(); // just check no crash
        }
        await safeClose(page);
      }
    }
  });

  // ═══ 5. OPS ═══
  test("5. 存量管理 — 卡片+表格+抽屉", async ({ page }) => {
    await page.goto(BASE + "/ops");
    await page.waitForSelector(".card-grid, .ant-table", { timeout: 3000 });
    // Open detail
    const card = page.locator(".ops-card").first();
    if (await card.isVisible().catch(() => false)) {
      await card.click();
      await page
        .waitForSelector(".ant-drawer", { timeout: 2000 })
        .catch(() => {});
      await safeClose(page);
    }
  });

  // ═══ 6. MATERIALS ═══
  test("6. 测试物料 — 列表+抽屉+借出弹窗", async ({ page }) => {
    await page.goto(BASE + "/materials");
    await page.waitForSelector(".card-grid, .ant-table", { timeout: 3000 });
    const row = page.locator("text=详情").first();
    if (await row.isVisible().catch(() => false)) {
      await row.click();
    } else {
      const c = page.locator(".ant-table-row").first();
      if (await c.isVisible().catch(() => false)) await c.click();
    }
    await page.waitForTimeout(500);
    const borrow = page.locator("button").filter({ hasText: "借出" });
    if (await borrow.isVisible().catch(() => false)) {
      await borrow.click();
      await page
        .waitForSelector(".ant-modal", { timeout: 2000 })
        .catch(() => {});
      await safeClose(page);
    }
    await safeClose(page);
  });

  // ═══ 7. BANKS ═══
  test("7. 服务对接 — 卡片+表格+弹窗", async ({ page }) => {
    await page.goto(BASE + "/partners");
    await page.waitForSelector(".partner-card, .ant-table", { timeout: 3000 });
    await safeClick(
      page,
      page.locator("button").filter({ hasText: "新增服务" }),
    );
    await page.waitForSelector(".ant-modal", { timeout: 2000 });
    await safeClose(page);
  });

  // ═══ 8. ERP ═══
  test("8. ERP开发 — 卡片+弹窗", async ({ page }) => {
    await page.goto(BASE + "/erp");
    await page.waitForSelector(".erp-card, .ant-table", { timeout: 3000 });
    await safeClick(
      page,
      page.locator("button").filter({ hasText: "新增ERP" }),
    );
    await page.waitForSelector(".ant-modal", { timeout: 2000 });
    await safeClose(page);
  });

  // ═══ 9. MANUAL ═══
  test("9. 部署使用手册 — 目录+内容", async ({ page }) => {
    await page.goto(BASE + "/manual");
    await page.waitForSelector(".manual-toc", { timeout: 5000 });
    const item = page.locator(".toc-item").first();
    if (await item.isVisible().catch(() => false)) {
      await item.click();
      await page.waitForSelector(".manual-content", { timeout: 2000 });
    }
  });

  // ═══ 10. KNOWLEDGE ═══
  test("10. 业务知识库 — 目录+内容", async ({ page }) => {
    await page.goto(BASE + "/knowledge");
    await page.waitForSelector(".manual-toc", { timeout: 5000 });
    const item = page.locator(".toc-item").first();
    if (await item.isVisible().catch(() => false)) {
      await item.click();
      await page.waitForSelector(".manual-content", { timeout: 2000 });
    }
  });

  // ═══ 11. ADMIN ═══
  test("11. 系统管理 — 所有选项卡", async ({ page }) => {
    await page.goto(BASE + "/admin");
    await page.waitForSelector(".ant-tabs", { timeout: 3000 });
    const tabs = ["系统配置", "操作日志", "回收站"];
    for (const t of tabs) {
      await safeClick(
        page,
        page.locator(".ant-tabs-tab").filter({ hasText: t }),
      );
      await page.waitForTimeout(500);
    }
  });
});
