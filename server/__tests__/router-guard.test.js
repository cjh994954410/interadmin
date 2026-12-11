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

  beforeAll(async () => {
    ({ resolveNavigation, routePermMap } = await loadGuard());
  });

  it("权限映射：知识库绑定 knowledge，服务对接绑定 banks，手册不映射", () => {
    expect(routePermMap.KnowledgeBase).toBe("knowledge");
    expect(routePermMap.PartnersPage).toBe("banks");
    expect(routePermMap.Manual).toBeUndefined();
    expect(routePermMap.Profile).toBeUndefined();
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

  it("首页与目标均不可见时回登录页（避免无限重定向）", () => {
    const user = { permissions: perms({ dashboard: "hidden", knowledge: "hidden" }) };
    expect(resolveNavigation({ to: KB, isLoggedIn: true, user })).toEqual({
      name: "Login",
    });
    // 死循环回归：跳转目标为 Login 后不再继续 redirect
    expect(
      resolveNavigation({
        to: { name: "Login", requiresAuth: false },
        isLoggedIn: true,
        user,
      }),
    ).toBeNull();
  });

  it("无权限映射的页面（部署使用手册）不受影响", () => {
    expect(
      resolveNavigation({ to: MANUAL, isLoggedIn: true, user: null }),
    ).toBeNull();
  });
});
