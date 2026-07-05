const { test, expect } = require("@playwright/test");

test("Smoke — Login → Dashboard → Navigate → Logout", async ({ page }) => {
  // 1. Login
  await page.goto("http://localhost:5173/login");
  await page.waitForLoadState("networkidle");
  await page.fill('input[placeholder="用户名"]', "admin");
  await page.fill('input[placeholder="密码"]', "Admin@2026");
  await page.click('button[type="submit"]');

  // Wait for redirect to dashboard
  await page.waitForURL("**/");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);

  // 2. Dashboard visible
  await expect(page.locator(".ant-statistic").first()).toBeVisible({
    timeout: 5000,
  });

  // 3. Navigate to Requirements
  await page.click("text=需求管理");
  await page.waitForURL("**/requirements**");
  await page.waitForTimeout(500);

  // 4. Navigate to Customers
  await page.click("text=客户营销");
  await page.waitForURL("**/customers**");
  await page.waitForTimeout(500);

  // 5. Navigate to Ops
  await page.click("text=存量管理");
  await page.waitForURL("**/ops**");
  await page.waitForTimeout(500);

  // 6. Back to Dashboard
  await page.click("text=首页统计");
  await page.waitForURL("**/");
  await page.waitForTimeout(500);

  // 7. Logout
  await page.click(".ant-layout-header .ant-space");
  await page.waitForTimeout(500);
  await page.click("text=退出登录");
  await page.waitForURL("**/login**");

  console.log("✅ Smoke test PASSED");
});
