/**
 * 路由守卫的纯函数决策逻辑。
 *
 * 抽成独立模块的原因：
 * 1. 不依赖 vue-router / localStorage / window，可被单元测试直接覆盖；
 * 2. 权限与跳转规则集中在一处，便于审阅。
 *
 * 返回值：null 表示放行；{ name } / { path } 表示需要重定向到目标。
 */

// 路由名 → 权限键。未列出的路由（如 Profile / Login）不受模块权限控制。
export const routePermMap = {
  Dashboard: "dashboard",
  RequirementsPage: "requirements",
  CustomersPage: "customers",
  DeploymentsPage: "deployments",
  OpsPage: "ops",
  MaterialsPage: "materials",
  PartnersPage: "banks",
  ErpPage: "erp",
  AdminPage: "admin",
  KnowledgeBase: "knowledge",
  Manual: "manual",
};

// 登录后 / 被拦截时的候选落地页，按侧边栏顺序排列
const LANDING_ROUTES = [
  { path: "/", permKey: "dashboard" },
  { path: "/requirements", permKey: "requirements" },
  { path: "/customers", permKey: "customers" },
  { path: "/deployments", permKey: "deployments" },
  { path: "/ops", permKey: "ops" },
  { path: "/materials", permKey: "materials" },
  { path: "/partners", permKey: "banks" },
  { path: "/erp", permKey: "erp" },
  { path: "/manual", permKey: "manual" },
  { path: "/knowledge", permKey: "knowledge" },
  { path: "/admin", permKey: "admin" },
];

const FALLBACK_PATH = "/profile"; // 不受模块权限控制，始终可访问

/**
 * 计算权限下第一个可访问的页面路径。
 * 全部模块都不可见时退回个人设置页，避免把人卡在登录页。
 * @param {Record<string,string>|null|undefined} permissions
 * @returns {string}
 */
export function firstAccessiblePath(permissions) {
  const p = permissions || {};
  const hit = LANDING_ROUTES.find((r) => p[r.permKey] !== "hidden");
  return hit ? hit.path : FALLBACK_PATH;
}

/**
 * @param {object} ctx
 * @param {{ name?: string, path?: string, requiresAuth?: boolean }} ctx.to 目标路由的轻量描述
 * @param {boolean} ctx.isLoggedIn 本地是否标记为已登录
 * @param {{ permissions?: Record<string, string> } | null} ctx.user 缓存的用户信息
 * @returns {{ name: string } | { path: string } | null}
 */
export function resolveNavigation({ to, isLoggedIn, user }) {
  // 1. 未登录访问受保护页面 → 登录页
  if (to?.requiresAuth && !isLoggedIn) return { name: "Login" };

  // 2. 公开页面、未登录或缺少路由名 → 放行
  if (!to?.requiresAuth || !isLoggedIn || !to.name) return null;
  const permKey = routePermMap[to.name];
  if (!permKey) return null;

  // 3. 受模块权限控制的页面：用户权限未加载时失败关闭（不得放行）
  const permissions = user?.permissions;
  if (!permissions) return { name: "Login" };

  // 4. 目标模块可见 → 放行
  if (permissions[permKey] !== "hidden") return null;

  // 5. 目标模块不可见：优先回首页
  if (permissions.dashboard !== "hidden") return { name: "Dashboard" };

  // 6. 首页也不可见：落到第一个有权限的页面（而不是踢回登录页，
  //    否则「登录成功却像是登录失败」）；全部不可见时退到个人设置。
  const fallback = firstAccessiblePath(permissions);
  if (fallback && fallback !== to.path) return { path: fallback };
  return { name: "Login" };
}
