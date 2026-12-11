<template>
  <div class="profile-page">
    <!-- Info Card -->
    <a-card title="个人信息" style="margin-bottom: 16px">
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">姓名</span
          ><span class="info-value">{{ auth.user?.name || "--" }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">用户名</span
          ><span class="info-value">{{ auth.user?.username || "--" }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">所属部门</span
          ><span class="info-value">{{ auth.user?.branch || "--" }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">角色</span
          ><span class="info-value"
            ><a-tag :color="isAdmin ? 'blue' : 'default'">{{
              isAdmin ? "管理员" : "普通成员"
            }}</a-tag></span
          >
        </div>
        <div class="info-item">
          <span class="info-label">最后登录</span
          ><span class="info-value">{{ fmtTime(auth.user?.lastLoginAt) }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">注册时间</span
          ><span class="info-value">{{ fmtTime(auth.user?.createdAt) }}</span>
        </div>
      </div>
    </a-card>

    <!-- Permissions -->
    <a-card title="模块权限" style="margin-bottom: 16px">
      <div class="perm-grid">
        <div v-for="m in permList" :key="m.key" class="perm-item">
          <span class="perm-name">{{ m.label }}</span>
          <a-tag :color="permColor(permLevels[m.key])" size="small">{{
            permLabel(permLevels[m.key])
          }}</a-tag>
        </div>
      </div>
    </a-card>

    <!-- Password -->
    <a-card title="修改密码">
      <a-form layout="vertical" style="max-width: 400px">
        <a-form-item label="当前密码"
          ><a-input-password
            v-model:value="oldPwd"
            placeholder="请输入当前密码"
        /></a-form-item>
        <a-form-item label="新密码"
          ><a-input-password
            v-model:value="newPwd"
            placeholder="至少8位，含字母和数字"
        /></a-form-item>
        <a-form-item label="确认新密码"
          ><a-input-password
            v-model:value="confirmPwd"
            placeholder="请再次输入新密码"
        /></a-form-item>
        <a-button type="primary" @click="changePassword" :loading="saving"
          >修改密码</a-button
        >
      </a-form>
    </a-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { message } from "ant-design-vue";
import api from "../api";
import { useAuthStore } from "../stores/useAuth";
import { useRouter } from "vue-router";

const router = useRouter();
const auth = useAuthStore();
const isAdmin = computed(() => auth.user?.permissions?.admin === "edit");
const oldPwd = ref("");
const newPwd = ref("");
const confirmPwd = ref("");
const saving = ref(false);

const permList = [
  { key: "dashboard", label: "首页统计" },
  { key: "requirements", label: "需求管理" },
  { key: "customers", label: "客户营销" },
  { key: "deployments", label: "部署跟踪" },
  { key: "ops", label: "存量管理" },
  { key: "materials", label: "测试物料" },
  { key: "banks", label: "服务对接" },
  { key: "erp", label: "ERP开发" },
  { key: "admin", label: "系统管理" },
  { key: "knowledge", label: "业务知识库" },
  { key: "manual", label: "部署使用手册" },
];

const permLevels = computed(() => auth.user?.permissions || {});
function permColor(l) {
  return { edit: "green", view: "blue", hidden: "default" }[l] || "default";
}
function permLabel(l) {
  return { edit: "可编辑", view: "只读", hidden: "不可见" }[l] || "--";
}
function fmtTime(t) {
  if (!t) return "--";
  const d = new Date(t);
  return isNaN(d) ? t : d.toLocaleString("zh-CN");
}

onMounted(async () => {
  if (!auth.user) await auth.fetchUser();
});

async function changePassword() {
  if (!oldPwd.value || !newPwd.value) {
    message.warning("请填写完整");
    return;
  }
  if (newPwd.value.length < 8) {
    message.warning("新密码至少8位");
    return;
  }
  if (newPwd.value !== confirmPwd.value) {
    message.warning("两次新密码不一致");
    return;
  }
  saving.value = true;
  try {
    await api.auth.changePassword(oldPwd.value, newPwd.value);
    message.success("密码已修改，请重新登录");
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("user");
    setTimeout(() => router.push("/login"), 1500);
  } catch (e) {
    message.error(e?.response?.data?.message || "修改失败");
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.profile-page {
  max-width: 700px;
  margin: 0 auto;
}
.info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 24px;
}
.info-item {
  display: flex;
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border-light);
}
.info-label {
  width: 72px;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  flex-shrink: 0;
}
.info-value {
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
}
.perm-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 8px 16px;
}
.perm-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
}
.perm-name {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}
</style>
