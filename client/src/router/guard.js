/**
 * 路由守卫的纯函数决策逻辑。
 *
 * 抽成独立模块的原因：
 * 1. 不依赖 vue-router / localStorage / window，可被单元测试直接覆盖；
 * 2. 权限与跳转规则集中在一处，便于审阅。
 *
 * 返回值：null 表示放行；{ name } 表示需要重定向到的路由名。
 */

// 路由名 → 权限键。未列出的路由（如 Manual / Profile / Login）不受模块权限控制。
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
};

/**
 * @param {object} ctx
 * @param {{ name?: string, requiresAuth?: boolean }} ctx.to 目标路由的轻量描述
 * @param {boolean} ctx.isLoggedIn 本地是否标记为已登录
 * @param {{ permissions?: Record<string, string> } | null} ctx.user 缓存的用户信息
 * @returns {{ name: string } | null}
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

  // 5. 目标模块不可见：优先回首页；
  //    若首页本身也不可见，则回登录页，避免「首页 → 首页」的无限重定向。
  if (permissions.dashboard !== "hidden") return { name: "Dashboard" };
  return { name: "Login" };
}
