import { createRouter, createWebHistory } from "vue-router";
import { resolveNavigation } from "./guard";

const routes = [
  {
    path: "/",
    name: "Dashboard",
    component: () => import("@/views/Dashboard.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/Login.vue"),
  },
  {
    path: "/requirements",
    name: "RequirementsPage",
    component: () => import("@/views/Requirements.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/customers",
    name: "CustomersPage",
    component: () => import("@/views/Customers.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/deployments",
    name: "DeploymentsPage",
    component: () => import("@/views/Deployments.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/ops",
    name: "OpsPage",
    component: () => import("@/views/Ops.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/materials",
    name: "MaterialsPage",
    component: () => import("@/views/Materials.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/partners",
    name: "PartnersPage",
    component: () => import("@/views/Partners.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/erp",
    name: "ErpPage",
    component: () => import("@/views/Erp.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/admin",
    name: "AdminPage",
    component: () => import("@/views/Admin.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/ai-config",
    name: "AiConfigPage",
    component: () => import("@/views/AiConfig.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/manual",
    name: "Manual",
    component: () => import("@/views/Manual.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/knowledge",
    name: "KnowledgeBase",
    component: () => import("@/views/KnowledgeBase.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/profile",
    name: "Profile",
    component: () => import("@/views/Profile.vue"),
    meta: { requiresAuth: true },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, from, next) => {
  // 兼容旧会话：优先 isLoggedIn flag，回退检查旧 token
  const isLoggedIn =
    localStorage.getItem("isLoggedIn") === "1" ||
    !!localStorage.getItem("token");

  let user = null;
  try {
    const cached = localStorage.getItem("user");
    if (cached) user = JSON.parse(cached);
  } catch (_) {
    /* 缓存损坏时按未登录权限处理 */
  }

  // 鉴权 + 模块权限判定集中在 guard.js（纯函数，可单测）
  const redirect = resolveNavigation({
    to: {
      name: to.name,
      path: to.path,
      requiresAuth: !!to.meta.requiresAuth,
    },
    isLoggedIn,
    user,
  });
  if (redirect) return next(redirect);

  next();
});

export default router;
