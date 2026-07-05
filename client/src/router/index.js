import { createRouter, createWebHistory } from "vue-router";

// Module-to-permission-key mapping for route guards
const routePermMap = {
  Dashboard: "dashboard",
  RequirementsPage: "requirements",
  CustomersPage: "customers",
  DeploymentsPage: "deployments",
  OpsPage: "ops",
  MaterialsPage: "materials",
  PartnersPage: "partners",
  ErpPage: "erp",
  AdminPage: "admin",
  Manual: "dashboard",
  KnowledgeBase: "dashboard",
  Profile: "dashboard",
};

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

  // Auth check
  if (to.meta.requiresAuth && !isLoggedIn) {
    return next({ name: "Login" });
  }

  // Permission check for authenticated routes
  if (to.meta.requiresAuth && isLoggedIn && to.name && routePermMap[to.name]) {
    const permKey = routePermMap[to.name];

    let user = null;
    try {
      const cached = localStorage.getItem("user");
      if (cached) user = JSON.parse(cached);
    } catch (_) {
      /* ignore */
    }

    if (user && user.permissions) {
      const perm = user.permissions[permKey];
      if (perm === "hidden") {
        return next({ name: "Dashboard" });
      }
    }
  }

  next();
});

export default router;
