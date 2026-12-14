const fs = require("node:fs");
const path = require("node:path");

// client/src/router/guard.js 是零依赖的纯 ESM 模块，可直接以 data URL 导入后测试，
// 保证测试跑的就是生产代码。
async function loadGuard() {
  const file = path.join(__dirname, "../../client/src/router/guard.js");
  const src = fs.readFileSync(file, "utf8");
  const url =
    "data:text/javascript;base64," + Buffer.from(src, "utf8").toString("base64");
  return import(url);
}

const perms = (over = {}) => ({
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
  knowledge: "view",
  ...over,
});

const KB = { name: "KnowledgeBase", requiresAuth: true };
const MANUAL = { name: "Manual", requiresAuth: true };

describe("路由守卫 resolveNavigation", () => {
  let resolveNavigation;
  let routePermMap;
  let firstAccessiblePath;

  beforeAll(async () => {
    ({ resolveNavigation, routePermMap, firstAccessiblePath } = await loadGuard());
  });

  it("权限映射：知识库→knowledge，手册→manual，服务对接→banks，个人设置不映射", () => {
    expect(routePermMap.KnowledgeBase).toBe("knowledge");
    expect(routePermMap.Manual).toBe("manual");
    expect(routePermMap.PartnersPage).toBe("banks");
    expect(routePermMap.Profile).toBeUndefined();
  });

  it("AI 助手不受模块权限控制（不做权限映射）", () => {
    expect(routePermMap.AiConfigPage).toBeUndefined();
    const user = { permissions: perms({ dashboard: "hidden", admin: "hidden" }) };
    expect(
      resolveNavigation({
        to: { name: "AiConfigPage", path: "/ai-config", requiresAuth: true },
        isLoggedIn: true,
        user,
      }),
    ).toBeNull();
  });

  it("未登录访问受保护页 → Login", () => {
    expect(
      resolveNavigation({ to: KB, isLoggedIn: false, user: null }),
    ).toEqual({ name: "Login" });
  });

  it("有 knowledge 权限可进入", () => {
    expect(
      resolveNavigation({ to: KB, isLoggedIn: true, user: { permissions: perms() } }),
    ).toBeNull();
  });

  it("knowledge=hidden 时回首页", () => {
    expect(
      resolveNavigation({
        to: KB,
        isLoggedIn: true,
        user: { permissions: perms({ knowledge: "hidden" }) },
      }),
    ).toEqual({ name: "Dashboard" });
  });

  it("权限未加载时失败关闭（不再放行）", () => {
    expect(
      resolveNavigation({ to: KB, isLoggedIn: true, user: null }),
    ).toEqual({ name: "Login" });
    expect(
      resolveNavigation({ to: KB, isLoggedIn: true, user: {} }),
    ).toEqual({ name: "Login" });
  });

  it("首页与目标均不可见时落到第一个有权限的页面（不再弹回登录页）", () => {
    const user = {
      permissions: perms({
        dashboard: "hidden",
        knowledge: "hidden",
        requirements: "view",
      }),
    };
    const redirect = resolveNavigation({ to: KB, isLoggedIn: true, user });
    expect(redirect).toEqual({ path: "/requirements" });
    // 跳转目标本身可见 → 放行，不会二次重定向
    expect(
      resolveNavigation({
        to: { name: "RequirementsPage", path: "/requirements", requiresAuth: true },
        isLoggedIn: true,
        user,
      }),
    ).toBeNull();
  });

  it("所有模块都不可见时落到个人设置页（始终可访问）", () => {
    const user = {
      permissions: perms({
        dashboard: "hidden",
        requirements: "hidden",
        customers: "hidden",
        deployments: "hidden",
        ops: "hidden",
        materials: "hidden",
        banks: "hidden",
        erp: "hidden",
        admin: "hidden",
        knowledge: "hidden",
        manual: "hidden",
      }),
    };
    expect(resolveNavigation({ to: KB, isLoggedIn: true, user })).toEqual({
      path: "/profile",
    });
    expect(
      resolveNavigation({
        to: { name: "Profile", path: "/profile", requiresAuth: true },
        isLoggedIn: true,
        user,
      }),
    ).toBeNull();
  });

  it("firstAccessiblePath：按侧边栏顺序返回首个可见页面", () => {
    expect(firstAccessiblePath(perms())).toBe("/");
    expect(firstAccessiblePath(perms({ dashboard: "hidden" }))).toBe(
      "/requirements",
    );
    expect(
      firstAccessiblePath(perms({ dashboard: "hidden", requirements: "hidden" })),
    ).toBe("/customers");
    // 空对象视为「未显式隐藏」，与守卫判定保持一致
    expect(firstAccessiblePath({})).toBe("/");
    expect(firstAccessiblePath(null)).toBe("/");
  });

  it("部署使用手册：manual 可见则放行，hidden 则回首页", () => {
    expect(
      resolveNavigation({ to: MANUAL, isLoggedIn: true, user: { permissions: perms() } }),
    ).toBeNull();
    expect(
      resolveNavigation({
        to: MANUAL,
        isLoggedIn: true,
        user: { permissions: perms({ manual: "hidden" }) },
      }),
    ).toEqual({ name: "Dashboard" });
  });

  it("个人设置（无权限映射）不受影响", () => {
    expect(
      resolveNavigation({
        to: { name: "Profile", requiresAuth: true },
        isLoggedIn: true,
        user: null,
      }),
    ).toBeNull();
  });
});
