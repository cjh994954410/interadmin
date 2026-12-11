<template>
  <a-row :gutter="24">
    <a-col :span="16">
      <div style="margin-bottom: 16px">
        <span style="margin-right: 8px">选择用户：</span>
        <a-select
          v-model:value="selectedUserId"
          placeholder="请选择用户"
          style="width: 240px"
          :options="permissionUserOptions"
          @change="onPermissionUserChange"
          allowClear
        />
      </div>
      <a-table
        v-if="selectedUserId"
        :columns="permColumns"
        :dataSource="permRows"
        :pagination="false"
        rowKey="key"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'perm'">
            <a-radio-group
              v-model:value="permissionsDraft[record.key]"
              button-style="solid"
              size="small"
            >
              <a-radio-button value="hidden">不可见</a-radio-button>
              <a-radio-button value="view">可查看</a-radio-button>
              <a-radio-button value="edit">可编辑</a-radio-button>
            </a-radio-group>
          </template>
        </template>
      </a-table>
      <div v-if="selectedUserId" style="margin-top: 16px">
        <a-space>
          <a-button
            type="primary"
            @click="savePermissions"
            :loading="permSaving"
            >保存权限</a-button
          >
          <a-button @click="quickSetPerms('edit')">设为管理员全编辑</a-button>
          <a-button @click="quickSetPerms('view')">设为成员全查看</a-button>
          <a-button @click="quickSetPerms('hidden')">设为浏览者全只读</a-button>
        </a-space>
      </div>
      <a-empty
        v-if="!selectedUserId"
        description="请选择用户后查看权限配置"
        style="margin-top: 60px"
      />
    </a-col>
    <a-col :span="8">
      <a-card title="权限说明" size="small">
        <div style="display: flex; align-items: center; margin-bottom: 8px">
          <a-tag color="default" style="margin-right: 8px">不可见</a-tag
          ><span style="font-size: 13px; color: #8c8c8c"
            >侧边栏隐藏，无法访问该模块</span
          >
        </div>
        <div style="display: flex; align-items: center; margin-bottom: 8px">
          <a-tag color="blue" style="margin-right: 8px">可查看</a-tag
          ><span style="font-size: 13px; color: #8c8c8c"
            >只读权限，可查看所有数据但不可编辑</span
          >
        </div>
        <div style="display: flex; align-items: center">
          <a-tag color="green" style="margin-right: 8px">可编辑</a-tag
          ><span style="font-size: 13px; color: #8c8c8c"
            >完整权限，可查看和编辑数据</span
          >
        </div>
      </a-card>
    </a-col>
  </a-row>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from "vue";
import { message } from "ant-design-vue";
import { useAuthStore } from "@/stores/useAuth";
import api from "@/api";

const props = defineProps({ initialUserId: { type: String, default: null } });
const auth = useAuthStore();

const selectedUserId = ref(props.initialUserId);
const permissionUsers = ref([]);
const permSaving = ref(false);

const moduleList = [
  { key: "dashboard", name: "首页统计" },
  { key: "requirements", name: "需求管理" },
  { key: "customers", name: "客户营销" },
  { key: "deployments", name: "部署跟踪" },
  { key: "ops", name: "存量管理" },
  { key: "materials", name: "测试物料" },
  { key: "banks", name: "服务对接" },
  { key: "erp", name: "ERP开发" },
  { key: "admin", name: "系统管理" },
  { key: "report", name: "AI报告" },
  { key: "knowledge", name: "业务知识库" },
  { key: "manual", name: "部署使用手册" },
];
const permColumns = [
  { title: "模块名", dataIndex: "name", key: "name", width: 140 },
  { title: "不可见 / 可查看 / 可编辑", key: "perm" },
];
const permRows = computed(() =>
  moduleList.map((m) => ({ key: m.key, name: m.name })),
);
const permissionUserOptions = computed(() =>
  permissionUsers.value.map((u) => ({
    value: u._id,
    label: u.name + " (" + u.username + ")",
  })),
);
const permissionsDraft = reactive({});

watch(
  () => props.initialUserId,
  (newVal) => {
    if (newVal) {
      selectedUserId.value = newVal;
      loadUserPermissions(newVal);
    }
  },
);

async function fetchPermissionUsers() {
  try {
    const res = await api.users.list();
    const body = res.data;
    permissionUsers.value = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body)
        ? body
        : [];
  } catch (_) {}
}

function onPermissionUserChange(userId) {
  if (!userId) {
    Object.keys(permissionsDraft).forEach((k) => delete permissionsDraft[k]);
    return;
  }
  loadUserPermissions(userId);
}

async function loadUserPermissions(userId) {
  try {
    const res = await api.users.list();
    const body = res.data;
    const allUsers = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body)
        ? body
        : [];
    const user = allUsers.find((u) => u._id === userId);
    Object.keys(permissionsDraft).forEach((k) => delete permissionsDraft[k]);
    moduleList.forEach((m) => {
      permissionsDraft[m.key] = user?.permissions?.[m.key] || "view";
    });
  } catch (_) {
    Object.keys(permissionsDraft).forEach((k) => delete permissionsDraft[k]);
    moduleList.forEach((m) => {
      permissionsDraft[m.key] = "view";
    });
  }
}

function quickSetPerms(value) {
  moduleList.forEach((m) => {
    permissionsDraft[m.key] = value;
  });
}

async function savePermissions() {
  if (!selectedUserId.value) {
    message.warning("请先选择用户");
    return;
  }
  permSaving.value = true;
  try {
    const perms = {};
    moduleList.forEach((m) => {
      perms[m.key] = permissionsDraft[m.key] || "view";
    });
    await api.users.update(selectedUserId.value, { permissions: perms });
    message.success("权限保存成功");
    await auth.fetchUser();
  } catch (_) {
    message.error("保存权限失败");
  } finally {
    permSaving.value = false;
  }
}

onMounted(() => {
  fetchPermissionUsers();
  if (props.initialUserId) loadUserPermissions(props.initialUserId);
});
</script>
