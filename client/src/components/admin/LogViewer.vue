<template>
  <div>
    <a-card size="small" style="margin-bottom: 16px">
      <a-space wrap>
        <a-input
          v-model:value="logFilters.user"
          placeholder="搜索操作人"
          style="width: 160px"
          allowClear
          @pressEnter="searchLogs"
        />
        <a-select
          v-model:value="logFilters.module"
          placeholder="选择模块"
          style="width: 140px"
          allowClear
          :options="logModuleOptions"
        />
        <a-range-picker
          v-model:value="logFilters.dateRange"
          :placeholder="['开始日期', '结束日期']"
        />
        <a-button type="primary" @click="searchLogs">查询</a-button>
        <a-button @click="exportLogs">导出</a-button>
      </a-space>
    </a-card>
    <a-card size="small" :loading="logsLoading" :bodyStyle="{ padding: 0 }">
      <a-empty
        v-if="!logsLoading && logs.length === 0"
        description="暂无操作日志"
        style="padding: 40px 0"
      />
      <div v-else>
        <div
          v-for="log in logs"
          :key="log._id"
          style="
            padding: 10px 16px;
            border-bottom: 1px solid #f0f0f0;
            display: flex;
            align-items: center;
            gap: 24px;
            font-size: 13px;
          "
        >
          <span style="color: #8c8c8c; min-width: 140px">{{
            formatDateTime(log.createdAt)
          }}</span>
          <span style="min-width: 80px; font-weight: 500">{{
            log.userName
          }}</span>
          <a style="color: #1890ff; min-width: 120px">{{ log.action }}</a>
          <span style="flex: 1; color: #595959">{{ log.detail }}</span>
          <span style="color: #8c8c8c; min-width: 120px; text-align: right">{{
            log.ip || "-"
          }}</span>
        </div>
      </div>
    </a-card>
    <div
      v-if="logPagination.total > logPagination.pageSize"
      style="margin-top: 16px; text-align: right"
    >
      <a-pagination
        v-model:current="logPagination.current"
        v-model:pageSize="logPagination.pageSize"
        :total="logPagination.total"
        showSizeChanger
        showQuickJumper
        :showTotal="(t) => '共 ' + t + ' 条'"
        @change="fetchLogs"
        @showSizeChange="fetchLogs"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from "vue";
import { message } from "ant-design-vue";
import dayjs from "dayjs";
import api from "@/api";

const logs = ref([]);
const logsLoading = ref(false);
const logFilters = reactive({ user: "", module: undefined, dateRange: [] });
const logPagination = reactive({ current: 1, pageSize: 20, total: 0 });
const logModuleOptions = [
  { value: "", label: "全部模块" },
  { value: "dashboard", label: "首页统计" },
  { value: "requirements", label: "需求管理" },
  { value: "customers", label: "客户营销" },
  { value: "deployments", label: "部署跟踪" },
  { value: "ops", label: "存量管理" },
  { value: "materials", label: "测试物料" },
  { value: "partners", label: "服务对接" },
  { value: "erp", label: "ERP开发" },
  { value: "admin", label: "系统管理" },
  { value: "report", label: "AI报告" },
];

function buildLogParams() {
  const p = { page: logPagination.current, limit: logPagination.pageSize };
  if (logFilters.user) p.userName = logFilters.user;
  if (logFilters.module) p.module = logFilters.module;
  if (logFilters.dateRange?.length === 2) {
    p.startDate = logFilters.dateRange[0].format("YYYY-MM-DD");
    p.endDate = logFilters.dateRange[1].format("YYYY-MM-DD");
  }
  return p;
}

async function fetchLogs() {
  logsLoading.value = true;
  try {
    const res = await api.logs.list(buildLogParams());
    const body = res.data;
    logs.value = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body)
        ? body
        : [];
    logPagination.total = body?.pagination?.total || body?.total || 0;
  } catch (_) {
    message.error("获取操作日志失败");
  } finally {
    logsLoading.value = false;
  }
}

function searchLogs() {
  logPagination.current = 1;
  fetchLogs();
}

async function exportLogs() {
  try {
    const params = buildLogParams();
    delete params.page;
    delete params.limit;
    const res = await api.logs.exportLogs(params);
    const blob =
      res instanceof Blob
        ? res
        : new Blob([JSON.stringify(res.data || res)], {
            type: "application/json",
          });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "操作日志_" + dayjs().format("YYYY-MM-DD") + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    message.success("导出成功");
  } catch (_) {
    message.error("导出失败");
  }
}

function formatDateTime(s) {
  if (!s) return "-";
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return dayjs(s).format("YYYY-MM-DD HH:mm");
}

onMounted(fetchLogs);
</script>
