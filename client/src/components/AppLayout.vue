<template>
  <div class="app-shell">
    <nav
      class="sidebar"
      :class="{ 'sidebar-mobile-open': sidebarOpen }"
      aria-label="主导航"
    >
      <div
        class="sidebar-overlay"
        @click="sidebarOpen = false"
        v-if="sidebarOpen"
      ></div>
      <div class="sidebar-brand" @click="$router.push('/')">
        <div class="brand-name">InterAdmin</div>
        <div class="brand-sub">Internal Management System</div>
      </div>
      <nav class="sidebar-nav">
        <a
          v-for="item in menuItems"
          :key="item.key"
          v-show="item.show"
          :href="item.key"
          :class="['nav-item', { active: currentKey === item.key }]"
          @click.prevent="onNavClick(item.key)"
        >
          <span class="nav-icon"><component :is="iconMap[item.key]" /></span>
          <span class="nav-label">{{ item.label }}</span>
          <span v-if="item.count" class="nav-badge">{{ item.count }}</span>
        </a>
        <div class="nav-divider" />
        <a
          v-if="showAdmin"
          :class="['nav-item', { active: currentKey === '/admin' }]"
          href="/admin"
          @click.prevent="onNavClick('/admin')"
        >
          <span class="nav-icon"><SettingOutlined /></span>
          <span class="nav-label">系统管理</span>
        </a>
      </nav>
      <div class="sidebar-footer">
        <div class="user-mini" @click="toggleUserMenu">
          <div class="user-avatar">{{ auth.user?.name?.charAt(0) }}</div>
          <span class="user-name">{{ auth.user?.name }}</span>
        </div>
        <div v-if="userMenuOpen" class="user-dropdown">
          <div class="user-dropdown-item" @click="$router.push('/profile')">
            个人设置
          </div>
          <div class="user-dropdown-item danger" @click="auth.logout()">
            退出登录
          </div>
        </div>
      </div>
    </nav>

    <main class="main-area">
      <header class="topbar">
        <h1 class="topbar-title">{{ pageTitle }}</h1>
        <div style="flex: 1; display: flex; justify-content: center">
          <GlobalSearch />
        </div>
        <MenuOutlined class="hamburger" @click="sidebarOpen = !sidebarOpen" />
        <a-badge :count="notifTotal" :overflow-count="99" size="small">
          <BellOutlined class="bell-icon" @click="notifOpen = !notifOpen" />
        </a-badge>
        <div v-if="notifOpen" class="notif-dropdown">
          <div
            v-if="notifItems.length === 0"
            style="
              padding: 16px;
              text-align: center;
              color: var(--color-text-muted);
              font-size: 13px;
            "
          >
            暂无待处理事项
          </div>
          <div
            v-for="n in notifItems"
            :key="n.msg"
            class="notif-item"
            @click="
              $router.push(n.link);
              notifOpen = false;
            "
          >
            <span class="notif-dot" :class="n.type"></span>
            <span>{{ n.msg }}</span>
          </div>
        </div>
      </header>
      <div class="content">
        <slot />
      </div>
    </main>
    <AiChat />

    <!-- Keyboard Shortcuts Help -->
    <a-modal
      v-model:open="shortcutsOpen"
      title="键盘快捷键"
      width="360px"
      :footer="null"
    >
      <div
        v-for="s in shortcuts"
        :key="s.key"
        style="
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid var(--color-border-light);
        "
      >
        <kbd
          style="
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            border-radius: 4px;
            padding: 2px 8px;
            font-size: 12px;
            font-family: inherit;
          "
          >{{ s.key }}</kbd
        >
        <span style="color: var(--color-text-secondary); font-size: 13px">{{
          s.desc
        }}</span>
      </div>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "../stores/useAuth";
import api from "../api";
import AiChat from "./AiChat.vue";
import GlobalSearch from "./GlobalSearch.vue";
import {
  HomeOutlined,
  FileTextOutlined,
  TeamOutlined,
  RocketOutlined,
  ToolOutlined,
  BoxPlotOutlined,
  BankOutlined,
  ApiOutlined,
  SettingOutlined,
  BookOutlined,
  ReadOutlined,
  BellOutlined,
  MenuOutlined,
} from "@ant-design/icons-vue";

const iconMap = {
  "/": HomeOutlined,
  "/requirements": FileTextOutlined,
  "/customers": TeamOutlined,
  "/deployments": RocketOutlined,
  "/ops": ToolOutlined,
  "/materials": BoxPlotOutlined,
  "/partners": BankOutlined,
  "/erp": ApiOutlined,
  "/admin": SettingOutlined,
  "/manual": BookOutlined,
  "/knowledge": ReadOutlined,
};

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const userMenuOpen = ref(false);
const notifOpen = ref(false);
const sidebarOpen = ref(false);
const shortcutsOpen = ref(false);
const notifItems = ref([]);
const notifTotal = ref(0);

async function fetchNotifications() {
  try {
    const res = await api.notifications.get();
    const d = res.data || res;
    notifItems.value = d.items || [];
    notifTotal.value = d.total || 0;
  } catch (e) {}
}

onMounted(async () => {
  if (auth.isLoggedIn && !auth.user) await auth.fetchUser();
  if (auth.isLoggedIn) {
    fetchNotifications();
  }
});

function toggleUserMenu() {
  userMenuOpen.value = !userMenuOpen.value;
}
function closeUserMenu(e) {
  if (!e.target.closest(".sidebar-footer")) userMenuOpen.value = false;
}
onMounted(() => document.addEventListener("click", closeUserMenu));
onUnmounted(() => document.removeEventListener("click", closeUserMenu));

// Keyboard shortcuts
const shortcuts = [
  { key: "Cmd+K / Ctrl+K", desc: "全局搜索" },
  { key: "Esc", desc: "关闭弹窗/下拉菜单" },
  { key: "?", desc: "显示快捷键帮助" },
];
function onKeydown(e) {
  if (e.key === "Escape") {
    notifOpen.value = false;
    userMenuOpen.value = false;
  }
  if (e.key === "?" && !e.target.closest("input,textarea,[contenteditable]")) {
    e.preventDefault();
    shortcutsOpen.value = !shortcutsOpen.value;
  }
}
onMounted(() => document.addEventListener("keydown", onKeydown));
onUnmounted(() => document.removeEventListener("keydown", onKeydown));

const pageTitles = {
  "/": "首页统计",
  "/requirements": "需求管理",
  "/customers": "客户营销",
  "/deployments": "部署跟踪",
  "/ops": "存量管理",
  "/materials": "测试物料",
  "/partners": "服务对接",
  "/erp": "ERP开发",
  "/admin": "系统管理",
  "/manual": "部署使用手册",
  "/knowledge": "常见知识库",
};
const pageTitle = computed(() => pageTitles[route.path] || "InterAdmin");

const perms = computed(() => auth.user?.permissions || {});
const showAdmin = computed(() => perms.value.admin !== "hidden");

const menuItems = computed(() => {
  const p = perms.value;
  return [
    { key: "/", label: "首页统计", show: p.dashboard !== "hidden" },
    {
      key: "/requirements",
      label: "需求管理",
      show: p.requirements !== "hidden",
    },
    { key: "/customers", label: "客户营销", show: p.customers !== "hidden" },
    {
      key: "/deployments",
      label: "部署跟踪",
      show: p.deployments !== "hidden",
    },
    { key: "/ops", label: "存量管理", show: p.ops !== "hidden" },
    { key: "/materials", label: "测试物料", show: p.materials !== "hidden" },
    { key: "/partners", label: "服务对接", show: p.banks !== "hidden" },
    { key: "/erp", label: "ERP开发", show: p.erp !== "hidden" },
    { key: "/manual", label: "部署使用手册", show: true },
    { key: "/knowledge", label: "业务知识库", show: p.knowledge !== "hidden" },
  ];
});

const currentKey = computed(() => route.path);

function onNavClick(key) {
  router.push(key);
  sidebarOpen.value = false;
}
</script>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
  background: var(--color-bg);
}

/* ── Sidebar ── */
.sidebar {
  width: var(--sidebar-width);
  min-width: var(--sidebar-width);
  background: var(--color-sidebar);
  display: flex;
  flex-direction: column;
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 20;
  overflow-y: auto;
  border-right: 1px solid var(--color-sidebar-border);
}
.sidebar-brand {
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: var(--header-height);
  padding: 0 var(--space-5);
  cursor: pointer;
  border-bottom: 1px solid var(--color-sidebar-border);
}
.brand-icon {
  width: 36px;
  height: 36px;
  background: var(--color-brand);
  color: #fff;
  font-size: var(--text-md);
  font-weight: var(--weight-bold);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius);
  flex-shrink: 0;
}
.brand-name {
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
  color: var(--color-text);
  line-height: 1.3;
}
.brand-sub {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

/* Nav */
.sidebar-nav {
  flex: 1;
  padding: var(--space-3) var(--space-3);
}
.nav-item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 0 var(--space-3);
  height: 40px;
  margin-bottom: 2px;
  border-radius: var(--radius);
  font-size: var(--text-sm);
  color: var(--color-sidebar-text);
  text-decoration: none;
  transition: all var(--duration-fast) var(--ease-out);
  position: relative;
}
.nav-item:hover {
  background: var(--color-sidebar-hover);
  color: var(--color-text);
}
.nav-item.active {
  background: var(--color-brand-dim);
  color: var(--color-brand);
  font-weight: var(--weight-semibold);
}
.nav-icon {
  font-size: 16px;
  width: 22px;
  text-align: center;
  flex-shrink: 0;
}
.nav-label {
  flex: 1;
  white-space: nowrap;
}
.nav-badge {
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  background: var(--color-brand);
  color: #fff;
  padding: 1px 7px;
  border-radius: 10px;
  min-width: 20px;
  text-align: center;
}
.nav-divider {
  height: 1px;
  background: var(--color-sidebar-border);
  margin: var(--space-4) var(--space-3);
}

/* Sidebar footer */
.sidebar-footer {
  padding: var(--space-3) var(--space-4);
  border-top: 1px solid var(--color-sidebar-border);
  position: relative;
}
.user-mini {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  cursor: pointer;
  padding: var(--space-2);
  border-radius: var(--radius);
}
.user-mini:hover {
  background: var(--color-sidebar-hover);
}
.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: var(--radius);
  background: var(--color-brand);
  color: #fff;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  display: flex;
  align-items: center;
  justify-content: center;
}
.user-name {
  font-size: var(--text-sm);
  color: var(--color-text);
  font-weight: var(--weight-medium);
}
.user-dropdown {
  position: absolute;
  bottom: 100%;
  left: var(--space-4);
  right: var(--space-4);
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  margin-bottom: var(--space-2);
  overflow: hidden;
  box-shadow: var(--shadow-md);
  border: 1px solid var(--color-border);
}
.user-dropdown-item {
  padding: var(--space-2) var(--space-4);
  font-size: var(--text-sm);
  cursor: pointer;
  color: var(--color-text-secondary);
}
.user-dropdown-item:hover {
  background: var(--color-bg-alt);
  color: var(--color-text);
}
.user-dropdown-item.danger {
  color: var(--color-danger);
}

/* ── Main ── */
.main-area {
  flex: 1;
  margin-left: var(--sidebar-width);
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* Topbar */
.topbar {
  height: var(--header-height);
  padding: 0 var(--space-6);
  display: flex;
  align-items: center;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: 10;
  backdrop-filter: blur(8px);
}
.topbar-title {
  font-size: var(--text-md);
  font-weight: var(--weight-semibold);
  color: var(--color-text);
  margin: 0;
}
/* Content */
.content {
  flex: 1;
  padding: var(--space-6);
  max-width: var(--content-max);
  width: 100%;
  margin: 0 auto;
}

/* Notifications */
.notif-dropdown {
  position: absolute;
  top: 48px;
  right: 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  width: 300px;
  max-height: 400px;
  overflow-y: auto;
  z-index: 100;
}
.notif-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  cursor: pointer;
  font-size: var(--text-sm);
  border-bottom: 1px solid var(--color-border-light);
}
.notif-item:hover {
  background: var(--color-bg);
}
.notif-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-text-muted);
  flex-shrink: 0;
}
.notif-dot.warning {
  background: #f59e0b;
}
.notif-dot.error {
  background: #ef4444;
}
.notif-dot.info {
  background: #2563eb;
}
.notif-dot.notice {
  background: #8b5cf6;
}
.hamburger {
  display: none;
  font-size: 20px;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 8px;
  margin-right: 4px;
}
.bell-icon {
  font-size: 18px;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 8px;
}
.sidebar-overlay {
  display: none;
}

@media (max-width: 1024px) {
  .hamburger {
    display: block !important;
  }
  .sidebar {
    display: none !important;
    position: fixed;
    z-index: 100;
    top: 0;
    left: 0;
    bottom: 0;
  }
  .sidebar.sidebar-mobile-open {
    display: flex !important;
    box-shadow: var(--shadow-lg);
    width: 260px !important;
  }
  .sidebar-overlay {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: -1;
  }
  .main-area {
    margin-left: 0 !important;
  }
  .topbar-stats {
    display: none;
  }
}
.page-enter-active,
.page-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.page-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
