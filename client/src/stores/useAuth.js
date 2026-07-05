import { defineStore } from "pinia";
import { ref, computed } from "vue";
import api from "../api";
import router from "../router";

export const useAuthStore = defineStore("auth", () => {
  // isLoggedIn flag only — the actual JWT is in httpOnly cookie (JS can't read it)
  const isLoggedInFlag = ref(localStorage.getItem("isLoggedIn") === "1");
  const user = ref(null);
  const loading = ref(false);
  const userLoaded = ref(false);

  const isLoggedIn = computed(() => isLoggedInFlag.value);

  async function login(username, password) {
    loading.value = true;
    try {
      const res = await api.auth.login(username, password);
      user.value = res.data.user;
      isLoggedInFlag.value = true;
      localStorage.setItem("isLoggedIn", "1");
      localStorage.setItem("user", JSON.stringify(res.data.user));
      // 迁移：清除旧 token（从现在起用 httpOnly cookie）
      localStorage.removeItem("token");
      return true;
    } catch (e) {
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function fetchUser() {
    try {
      const res = await api.auth.getMe();
      user.value = res.data.user || res.data;
      userLoaded.value = true;
      localStorage.setItem("user", JSON.stringify(user.value));
      isLoggedInFlag.value = true;
      localStorage.setItem("isLoggedIn", "1");
      // 迁移：旧 token 验证成功后清除，后续用 httpOnly cookie
      localStorage.removeItem("token");
    } catch (e) {
      userLoaded.value = true;
      logout();
    }
  }

  async function logout() {
    try {
      await api.auth.logout();
    } catch (_) {
      // 即使清除 cookie 失败也要清理本地状态
    }
    isLoggedInFlag.value = false;
    user.value = null;
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("user");
    localStorage.removeItem("token"); // 清除旧 token 残留
    router.push("/login");
  }

  return {
    user,
    loading,
    userLoaded,
    isLoggedIn,
    login,
    fetchUser,
    logout,
  };
});
