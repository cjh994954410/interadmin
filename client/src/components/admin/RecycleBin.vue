<template>
  <div>
    <a-card size="small" style="margin-bottom: 16px">
      <a-space>
        <span>选择模块：</span>
        <a-select
          v-model:value="recycleModule"
          style="width: 160px"
          :placeholder="recycleModuleOptions.length ? '请选择模块' : '暂无可回收模块'"
          :disabled="!recycleModuleOptions.length"
          @change="fetchRecycleBin"
          :options="recycleModuleOptions"
        />
        <a-button type="primary" size="small" @click="fetchRecycleBin"
          >刷新</a-button
        >
      </a-space>
    </a-card>
    <a-table
      :columns="recycleColumns"
      :dataSource="recycleData"
      :loading="recycleLoading"
      :pagination="false"
      rowKey="_id"
      size="small"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'name'">{{
          record.name ||
          record.customerName ||
          record.title ||
          record.code ||
          record.vendor ||
          "--"
        }}</template>
        <!-- 模块列：显示菜单中的模块名称，而非内部键值 -->
        <template v-if="column.key === 'module'">{{
          recycleModuleLabel(record.__module)
        }}</template>
        <template v-if="column.key === 'deletedAt'">{{
          formatDateTime(record.updatedAt)
        }}</template>
        <template v-if="column.key === 'action'">
          <a-popconfirm
            title="确认恢复？"
            @confirm="restoreRecycleItem(record)"
          >
            <a style="color: #52c41a">恢复</a>
          </a-popconfirm>
        </template>
      </template>
    </a-table>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { message } from "ant-design-vue";
import client from "@/api/client";
import { useAuthStore } from "@/stores/useAuth";
import { visibleRecycleModules, recycleModuleLabel } from "@/config/menu";
import { formatDateTime } from "@/utils/datetime";

const auth = useAuthStore();

// 菜单中被隐藏（不可见）的模块，不在回收站下拉中展示
const recycleModuleOptions = computed(() =>
  visibleRecycleModules(auth.user?.permissions),
);

const recycleModule = ref(undefined);
const recycleData = ref([]);
const recycleLoading = ref(false);
const recycleColumns = [
  { title: "名称", key: "name" },
  { title: "模块", key: "module", width: 120 },
  { title: "删除时间", key: "deletedAt", width: 170 },
  { title: "操作", key: "action", width: 80 },
];

async function fetchRecycleBin() {
  if (!recycleModule.value) {
    recycleData.value = [];
    return;
  }
  recycleLoading.value = true;
  try {
    const res = await client.get(`/recycle/${recycleModule.value}`);
    const body = res.data;
    const list = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body)
        ? body
        : [];
    recycleData.value = list.map((d) => ({
      ...d,
      __module: recycleModule.value,
    }));
  } catch (_) {
    recycleData.value = [];
  } finally {
    recycleLoading.value = false;
  }
}

async function restoreRecycleItem(record) {
  try {
    await client.put(`/recycle/${record.__module}/${record._id}/restore`);
    message.success("已恢复");
    fetchRecycleBin();
  } catch (_) {
    message.error("恢复失败");
  }
}

// 选项随权限变化：当前选中项被隐藏时自动切到第一个可用模块
watch(
  recycleModuleOptions,
  (opts) => {
    if (!opts.length) {
      recycleModule.value = undefined;
      recycleData.value = [];
      return;
    }
    if (!opts.some((o) => o.value === recycleModule.value)) {
      recycleModule.value = opts[0].value;
      fetchRecycleBin();
    }
  },
  { immediate: true },
);

onMounted(fetchRecycleBin);
</script>
