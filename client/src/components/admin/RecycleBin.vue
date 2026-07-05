<template>
  <div>
    <a-card size="small" style="margin-bottom: 16px">
      <a-space>
        <span>选择模块：</span>
        <a-select
          v-model:value="recycleModule"
          style="width: 160px"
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
import { ref, onMounted } from "vue";
import { message } from "ant-design-vue";
import client from "@/api/client";

const recycleModule = ref("customers");
const recycleModuleOptions = [
  { value: "customers", label: "客户营销" },
  { value: "deployments", label: "部署跟踪" },
  { value: "ops", label: "存量管理" },
  { value: "materials", label: "测试物料" },
  { value: "requirements", label: "需求管理" },
  { value: "partners", label: "服务对接" },
  { value: "erp", label: "ERP开发" },
];
const recycleData = ref([]);
const recycleLoading = ref(false);
const recycleColumns = [
  { title: "名称", key: "name" },
  { title: "模块", dataIndex: "__module", width: 100 },
  { title: "删除时间", dataIndex: "updatedAt", width: 160 },
  { title: "操作", key: "action", width: 80 },
];

async function fetchRecycleBin() {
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

onMounted(fetchRecycleBin);
</script>
