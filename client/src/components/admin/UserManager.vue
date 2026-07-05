<template>
  <div>
    <div style="margin-bottom: 16px">
      <a-button type="primary" @click="openCreateUserModal"
        >+ 新增用户</a-button
      >
    </div>
    <a-table
      :columns="userColumns"
      :dataSource="users"
      :loading="usersLoading"
      :pagination="false"
      rowKey="_id"
      size="middle"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'status'">
          <a-badge
            :status="record.status === 'active' ? 'success' : 'error'"
            :text="record.status === 'active' ? '激活' : '已禁用'"
          />
        </template>
        <template v-if="column.key === 'actions'">
          <a-space>
            <a @click="openEditUserModal(record)">编辑</a>
            <a @click="$emit('edit-permissions', record._id)">权限</a>
            <template v-if="record.status === 'active'">
              <a-popconfirm
                title="确认禁用该用户？"
                @confirm="toggleUserStatus(record, 'disable')"
              >
                <a style="color: #faad14">禁用</a>
              </a-popconfirm>
            </template>
            <template v-else>
              <a-popconfirm
                title="确认启用该用户？"
                @confirm="toggleUserStatus(record, 'enable')"
              >
                <a style="color: #52c41a">启用</a>
              </a-popconfirm>
            </template>
          </a-space>
        </template>
      </template>
    </a-table>

    <a-modal
      v-model:open="userModalVisible"
      :title="userModalMode === 'create' ? '新增用户' : '编辑用户'"
      @ok="submitUserForm"
      :confirmLoading="userSubmitting"
    >
      <a-form :model="userForm" layout="vertical">
        <a-form-item label="姓名" required
          ><a-input v-model:value="userForm.name" placeholder="请输入姓名"
        /></a-form-item>
        <a-form-item label="用户名" required
          ><a-input
            v-model:value="userForm.username"
            placeholder="请输入用户名"
        /></a-form-item>
        <a-form-item label="所属部门" required>
          <a-select
            v-model:value="userForm.branch"
            mode="combobox"
            placeholder="选择或输入部门"
            :options="branchOptions"
            allowClear
            show-search
          />
        </a-form-item>
        <a-form-item v-if="userModalMode === 'create'" label="初始密码"
          ><a-input :value="userForm.password" disabled
        /></a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { message } from "ant-design-vue";
import dayjs from "dayjs";
import { useDictStore } from "@/stores/useDict";
import api from "@/api";

defineEmits(["edit-permissions"]);
const dictStore = useDictStore();

const users = ref([]);
const usersLoading = ref(false);
const userColumns = [
  { title: "姓名", dataIndex: "name", key: "name" },
  { title: "用户名", dataIndex: "username", key: "username" },
  { title: "所属部门", dataIndex: "branch", key: "branch" },
  { title: "状态", key: "status", width: 100 },
  { title: "最后登录", dataIndex: "lastLogin", key: "lastLogin" },
  { title: "创建时间", dataIndex: "createdAt", key: "createdAt" },
  { title: "操作", key: "actions", width: 220 },
];

const userModalVisible = ref(false);
const userModalMode = ref("create");
const userSubmitting = ref(false);
const editingUserId = ref(null);
const userForm = reactive({
  name: "",
  username: "",
  branch: undefined,
  password: "",
});

const branchOptions = computed(() => {
  const branches = dictStore.branches || [];
  return branches.map((b) => ({ value: b, label: b }));
});

function initUserForm() {
  userForm.name = "";
  userForm.username = "";
  userForm.branch = undefined;
  userForm.password = "";
}

async function fetchUsers() {
  usersLoading.value = true;
  try {
    const res = await api.users.list();
    const body = res.data;
    const list = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body)
        ? body
        : [];
    users.value = list.map((u) => ({
      ...u,
      lastLogin: u.lastLoginAt
        ? dayjs(u.lastLoginAt).format("YYYY-MM-DD HH:mm")
        : "-",
      createdAt: u.createdAt
        ? dayjs(u.createdAt).format("YYYY-MM-DD HH:mm")
        : "-",
    }));
  } catch (_) {
    message.error("获取用户列表失败");
  } finally {
    usersLoading.value = false;
  }
}

function openCreateUserModal() {
  userModalMode.value = "create";
  editingUserId.value = null;
  initUserForm();
  userModalVisible.value = true;
}
function openEditUserModal(record) {
  userModalMode.value = "edit";
  editingUserId.value = record._id;
  userForm.name = record.name;
  userForm.username = record.username;
  userForm.branch = record.branch || undefined;
  userModalVisible.value = true;
}

async function submitUserForm() {
  if (!userForm.name || !userForm.username) {
    message.warning("请填写姓名和用户名");
    return;
  }
  if (!userForm.branch) {
    message.warning("请选择所属部门");
    return;
  }
  userSubmitting.value = true;
  try {
    const payload = {
      name: userForm.name,
      username: userForm.username,
      branch: userForm.branch,
    };
    if (userModalMode.value === "create") {
      payload.password = userForm.password;
      await api.users.create(payload);
      message.success("用户创建成功");
    } else {
      await api.users.update(editingUserId.value, payload);
      message.success("用户信息已更新");
    }
    userModalVisible.value = false;
    fetchUsers();
  } catch (e) {
    message.error(e?.response?.data?.message || "操作失败");
  } finally {
    userSubmitting.value = false;
  }
}

async function toggleUserStatus(record, action) {
  try {
    if (action === "disable") {
      await api.users.disable(record._id);
      message.success("用户已禁用");
    } else {
      await api.users.enable(record._id);
      message.success("用户已启用");
    }
    fetchUsers();
  } catch (_) {
    message.error("操作失败");
  }
}

onMounted(() => {
  dictStore.fetchDict();
  fetchUsers();
});
defineExpose({ fetchUsers });
</script>
