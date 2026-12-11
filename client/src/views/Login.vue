<template>
  <div class="login-shell">
    <!-- Geometric grid background -->
    <div class="bg-grid"></div>

    <!-- Left brand area -->
    <div class="login-left">
      <div class="left-content">
        <div class="partner-badge">InterAdmin</div>
        <h1 class="sys-title">交通银行香蜜支行知识图库</h1>
      </div>
    </div>

    <!-- Right form card -->
    <div class="login-right">
      <div class="glass-card">
        <div class="card-header">
          <h2>登录</h2>
          <p>请输入您的账号信息</p>
        </div>
        <a-form :model="form" @finish="handleLogin" layout="vertical">
          <a-form-item
            name="username"
            :rules="[{ required: true, message: '请输入用户名' }]"
          >
            <a-input
              v-model:value="form.username"
              size="large"
              placeholder="用户名"
              autocomplete="username"
            />
          </a-form-item>
          <a-form-item
            name="password"
            :rules="[{ required: true, message: '请输入密码' }]"
          >
            <a-input-password
              v-model:value="form.password"
              size="large"
              placeholder="密码"
              autocomplete="current-password"
            />
          </a-form-item>
          <a-button
            type="primary"
            html-type="submit"
            size="large"
            :loading="loading"
            block
            >登 录</a-button
          >
        </a-form>
        <a-alert
          v-if="error"
          :message="error"
          type="error"
          show-icon
          style="margin-top: 12px"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/useAuth";
import { firstAccessiblePath } from "../router/guard";

const router = useRouter();
const auth = useAuthStore();
const form = ref({ username: "", password: "" });
const loading = ref(false);
const error = ref("");

async function handleLogin() {
  loading.value = true;
  error.value = "";
  const ok = await auth.login(form.value.username, form.value.password);
  loading.value = false;
  if (ok) {
    await auth.fetchUser();
    // 首页不可见时落到第一个有权限的页面，避免登录后被弹回登录页
    router.push(firstAccessiblePath(auth.user?.permissions));
  } else {
    error.value = "用户名或密码错误";
  }
}
</script>

<style scoped>
.login-shell {
  display: flex;
  min-height: 100vh;
  position: relative;
  overflow: hidden;
  background: linear-gradient(
    135deg,
    #0a1628 0%,
    #122340 40%,
    #1a3a5c 70%,
    #1e4d7a 100%
  );
}

/* Grid overlay */
.bg-grid {
  position: absolute;
  inset: 0;
  z-index: 0;
  opacity: 0.06;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
  background-size: 60px 60px;
}

/* Left side */
.login-left {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
}
.left-content {
  text-align: center;
  padding: 60px;
}

/* 窄屏收敛内边距，保证标题有足够宽度 */
@media (max-width: 768px) {
  .left-content {
    padding: 24px 16px;
  }
}
.partner-badge {
  display: inline-block;
  font-size: 13px;
  color: #c4a24a;
  letter-spacing: 6px;
  padding: 6px 20px;
  border: 1px solid rgba(196, 162, 74, 0.3);
  border-radius: 4px;
  margin-bottom: 24px;
  text-transform: uppercase;
}
.sys-title {
  /* 单行主标题，统一字号：随视口平滑缩放，窄屏不溢出 */
  font-size: clamp(24px, 2.8vw, 40px);
  font-weight: 700;
  color: #fff;
  margin: 0;
  letter-spacing: 2px;
  line-height: 1.25;
  text-shadow: 0 2px 20px rgba(0, 0, 0, 0.3);
}

/* Right glass card */
.login-right {
  flex: 0 0 480px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
}
.glass-card {
  width: 380px;
  padding: 48px 40px;
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.3);
}
.card-header {
  margin-bottom: 32px;
}
.card-header h2 {
  font-size: 24px;
  font-weight: 700;
  color: #fff;
  margin: 0 0 8px;
}
.card-header p {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.45);
  margin: 0;
}

:deep(.ant-input),
:deep(.ant-input-affix-wrapper) {
  background: rgba(255, 255, 255, 0.06) !important;
  border: 1px solid rgba(255, 255, 255, 0.15) !important;
  border-radius: 10px !important;
  color: #fff !important;
  width: 100% !important;
}
:deep(.ant-input::placeholder) {
  color: rgba(255, 255, 255, 0.35) !important;
}
:deep(.ant-input-suffix) {
  background: transparent !important;
}
:deep(.ant-input-password-icon) {
  color: rgba(255, 255, 255, 0.75) !important;
}
:deep(.ant-input-affix-wrapper:focus-within) {
  background: rgba(255, 255, 255, 0.1) !important;
  border-color: rgba(37, 99, 235, 0.4) !important;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.1) !important;
}
:deep(.ant-btn-primary) {
  height: 46px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 600;
  background: linear-gradient(135deg, #2563eb, #1d4ed8) !important;
  border: none !important;
  box-shadow: 0 4px 16px rgba(37, 99, 235, 0.3);
}
:deep(.ant-btn-primary:hover) {
  box-shadow: 0 6px 24px rgba(37, 99, 235, 0.5);
}
:deep(.ant-form-item-label > label) {
  color: rgba(255, 255, 255, 0.6) !important;
}
</style>
