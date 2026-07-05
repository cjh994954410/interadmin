const { test, expect } = require("@playwright/test");

test("Quick check — login and dashboard", async ({ page }) => {
  // Capture console errors
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("http://localhost:5173/login");
  await page.waitForLoadState("networkidle");
  console.log("Login page title:", await page.title());

  await page.fill('input[placeholder="用户名"]', "admin");
  await page.fill('input[placeholder="密码"]', "Admin@2026");
  await page.click('button[type="submit"]');

  await page.waitForTimeout(3000);
  const url = page.url();
  console.log("After login URL:", url);
  console.log("Page title:", await page.title());

  if (errors.length > 0) {
    console.log("JS ERRORS:");
    errors.forEach((e) => console.log("  ", e));
  }

  // Check if dashboard content is visible
  const hasContent = await page
    .locator(".ant-statistic, .dashboard, .ant-card, .week-calendar")
    .first()
    .isVisible()
    .catch(() => false);
  console.log("Has dashboard content:", hasContent);

  // Take screenshot
  await page.screenshot({ path: "dashboard-check.png", fullPage: false });
  console.log("Screenshot saved");

  // Check what's actually on the page
  const body = await page.locator("body").innerText();
  console.log("Body text (first 300):", body.slice(0, 300));
});
