/**
 * 侧边栏菜单的单一数据源。
 *
 * 侧边栏（AppLayout）与回收站「选择模块」（RecycleBin）共用此清单，
 * 因此新增/调整菜单项时，回收站下拉会自动同步，无需两处维护。
 *
 * 字段说明：
 *   path          路由路径（菜单点击跳转 / 图标映射键）
 *   label         菜单显示名
 *   perm          权限键（hidden 时菜单与回收站均不展示）
 *   recycleModule 对应回收站模块键；null 表示该页面没有可回收数据，不进回收站
 */
export const MENU_ITEMS = [
  {
    path: "/",
    label: "首页统计",
    perm: "dashboard",
    recycleModule: "dashboard",
  },
  {
    path: "/requirements",
    label: "需求管理",
    perm: "requirements",
    recycleModule: "requirements",
  },
  {
    path: "/customers",
    label: "客户营销",
    perm: "customers",
    recycleModule: "customers",
  },
  {
    path: "/deployments",
    label: "部署跟踪",
    perm: "deployments",
    recycleModule: "deployments",
  },
  { path: "/ops", label: "存量管理", perm: "ops", recycleModule: "ops" },
  {
    path: "/materials",
    label: "测试物料",
    perm: "materials",
    recycleModule: "materials",
  },
  {
    path: "/partners",
    label: "服务对接",
    perm: "banks",
    recycleModule: "banks",
  },
  { path: "/erp", label: "ERP开发", perm: "erp", recycleModule: "erp" },
  {
    path: "/manual",
    label: "部署使用手册",
    perm: "manual",
    recycleModule: "manual",
  },
  {
    path: "/knowledge",
    label: "业务知识库",
    perm: "knowledge",
    recycleModule: "knowledge",
  },
];

/**
 * 侧边栏底部「工具区」菜单（与主导航用分隔线隔开）。
 * perm 为 null 表示不受模块权限控制，始终显示（如 AI 助手）。
 */
export const UTILITY_ITEMS = [
  { path: "/ai-config", label: "AI 助手", perm: null },
  { path: "/admin", label: "系统管理", perm: "admin" },
];

/**
 * 回收站「选择模块」的可选清单：派生自上面的菜单数据源。
 * 规则与侧边栏一致 —— 权限为 hidden 的模块不展示；无回收数据的模块不进入。
 * @param {Record<string,string>|null|undefined} permissions
 * @returns {{ value: string, label: string }[]}
 */
export function visibleRecycleModules(permissions) {
  const p = permissions || {};
  return MENU_ITEMS.filter(
    (m) => m.recycleModule && p[m.perm] !== "hidden",
  ).map((m) => ({ value: m.recycleModule, label: m.label }));
}

/**
 * 回收站模块键 → 菜单名称（用于表格「模块」列反显）。
 * @param {string|undefined} moduleValue
 * @returns {string}
 */
export function recycleModuleLabel(moduleValue) {
  const hit = MENU_ITEMS.find((m) => m.recycleModule === moduleValue);
  return hit ? hit.label : moduleValue || "--";
}
