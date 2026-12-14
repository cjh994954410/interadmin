<template>
  <div class="admin-page">
    <a-tabs v-model:activeKey="activeTab">
      <a-tab-pane key="users" tab="用户管理">
        <UserManager
          ref="userManagerRef"
          @edit-permissions="onEditPermissions"
        />
      </a-tab-pane>
      <a-tab-pane key="permissions" tab="模块权限">
        <PermissionEditor
          ref="permEditorRef"
          :initialUserId="permTargetUserId"
        />
      </a-tab-pane>
      <a-tab-pane key="dict" tab="数据字典">
        <DictManager ref="dictManagerRef" />
      </a-tab-pane>
      <a-tab-pane key="logs" tab="操作日志">
        <LogViewer ref="logViewerRef" />
      </a-tab-pane>
      <a-tab-pane key="recycle" tab="回收站">
        <RecycleBin ref="recycleBinRef" />
      </a-tab-pane>
      <a-tab-pane key="config" tab="系统配置">
        <SysConfigEditor ref="sysConfigRef" />
      </a-tab-pane>
      <a-tab-pane key="ai" tab="AI 助手">
        <AiConfigEditor />
      </a-tab-pane>
      <a-tab-pane key="updates" tab="更新日志">
        <UpdateLog />
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script setup>
import { ref, onMounted, watchEffect } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/useAuth";
import { message } from "ant-design-vue";
import UserManager from "@/components/admin/UserManager.vue";
import PermissionEditor from "@/components/admin/PermissionEditor.vue";
import DictManager from "@/components/admin/DictManager.vue";
import LogViewer from "@/components/admin/LogViewer.vue";
import RecycleBin from "@/components/admin/RecycleBin.vue";
import SysConfigEditor from "@/components/admin/SysConfigEditor.vue";
import AiConfigEditor from "@/components/admin/AiConfigEditor.vue";
import UpdateLog from "@/components/admin/UpdateLog.vue";

const router = useRouter();
const auth = useAuthStore();

const activeTab = ref("users");
const permTargetUserId = ref(null);

// Refs to child components for lazy loading
const userManagerRef = ref(null);
const permEditorRef = ref(null);
const dictManagerRef = ref(null);
const logViewerRef = ref(null);
const recycleBinRef = ref(null);
const sysConfigRef = ref(null);

// Cross-tab navigation: UserManager → PermissionEditor
function onEditPermissions(userId) {
  permTargetUserId.value = userId;
  activeTab.value = "permissions";
}

// Admin permission guard
watchEffect(() => {
  if (!auth.userLoaded) return;
  if (!auth.user || auth.user.permissions?.admin === "hidden") {
    message.warning("无系统管理权限");
    router.push("/");
  }
});

onMounted(() => {
  userManagerRef.value?.fetchUsers();
  dictManagerRef.value?.fetchDict();
});
</script>
