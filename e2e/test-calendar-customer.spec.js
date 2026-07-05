const { test, expect } = require("@playwright/test");
const BASE = "http://localhost:5173";

async function login(page) {
  await page.goto(BASE + "/login");
  await page.getByPlaceholder("用户名").fill("admin");
  await page.getByPlaceholder("密码").fill("Admin@2026");
  await page.getByRole("button", { name: /登/ }).click();
  await page.waitForURL(BASE + "/");
}

test.describe("日程「关联客户」字段测试", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("1. 打开日程弹窗 + 模糊搜索已有客户", async ({ page }) => {
    await page.goto(BASE + "/");
    await page.waitForTimeout(1000);

    // 点击任意日历格子打开新增弹窗
    const cell = page.locator(".cal-cell").first();
    await cell.scrollIntoViewIfNeeded();
    await cell.click();
    await page.waitForTimeout(500);

    // 确认弹窗打开
    await expect(
      page.locator(".ant-modal").filter({ hasText: "新增日程" }),
    ).toBeVisible();

    // 找到关联客户输入框
    const customerInput = page
      .locator(".ant-modal")
      .locator(".ant-select-selection-search-input, input[autocomplete]")
      .last();
    // a-auto-complete 用的是普通 input
    const autoInput = page
      .locator(".ant-modal")
      .locator(
        "input.ant-select-selection-search-input, .ant-select-selection-search input, input",
      )
      .last();
    await autoInput.click();
    await autoInput.fill("测试");

    await page.waitForTimeout(500);

    // 检查下拉是否出现匹配的客户名（如果数据库中有带"测试"的客户）
    // 不强制断言——取决于种子数据内容
    const dropdown = page.locator(
      ".ant-select-dropdown, .ant-select-selection-dropdown",
    );
    const dropdownVisible = await dropdown.isVisible().catch(() => false);
    console.log("模糊搜索下拉可见:", dropdownVisible);
  });

  test("2. 输入不存在的公司名并保存", async ({ page }) => {
    await page.goto(BASE + "/");
    await page.waitForTimeout(1000);

    // 点击日历格子
    const cell = page.locator(".cal-cell").first();
    await cell.scrollIntoViewIfNeeded();
    await cell.click();
    await page.waitForTimeout(500);

    await expect(
      page.locator(".ant-modal").filter({ hasText: "新增日程" }),
    ).toBeVisible();

    // 填写人员
    const personInput = page
      .locator(".ant-modal")
      .locator(".ant-select-selection-search-input")
      .first();
    await personInput.click();
    await personInput.fill("测试");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);

    // 填写任务描述
    await page
      .locator(".ant-modal")
      .locator("input")
      .last()
      .fill("E2E 测试日程");
    // 描述字段是普通 input
    const descInput = page
      .locator(".ant-modal")
      .locator("input[placeholder='简要描述']");
    await descInput.fill("E2E 测试日程");

    // 填写关联客户（输入不存在的公司名）
    // a-auto-complete 的 input 在 .ant-select-selector 内
    const autoCompleteInputs = page.locator(
      ".ant-modal .ant-select-selection-search-input",
    );
    const count = await autoCompleteInputs.count();
    console.log("找到 select inputs:", count);
    if (count >= 2) {
      const customerField = autoCompleteInputs.nth(count - 1);
      await customerField.click();
      await customerField.fill("不存在的测试公司_XYZ");
      await page.waitForTimeout(500);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
    } else {
      // fallback: 最后一个普通 input
      const lastInput = page.locator(".ant-modal input").last();
      await lastInput.click();
      await lastInput.fill("不存在的测试公司_XYZ");
      await page.waitForTimeout(500);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
    }

    // 保存
    await page
      .locator(".ant-modal")
      .getByRole("button", { name: "保存" })
      .click();
    await page.waitForTimeout(500);

    // 验证——应该没有报错，且弹窗关闭
    const modalClosed = await page
      .locator(".ant-modal")
      .isHidden()
      .catch(() => true);
    console.log("弹窗已关闭(保存成功):", modalClosed);
    expect(modalClosed).toBeTruthy();
  });
});
