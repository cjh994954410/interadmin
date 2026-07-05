<template>
  <div class="dep-page">
    <div class="action-bar">
      <a-button type="primary" @click="openCreateModal"
        ><plus-outlined /> 新建部署</a-button
      >
      <a-input-search
        v-model:value="searchText"
        placeholder="搜索客户..."
        style="width: 240px"
        allow-clear
      />
      <a-radio-group
        v-model:value="depViewMode"
        button-style="solid"
        size="small"
      >
        <a-radio-button value="kanban">看板</a-radio-button>
        <a-radio-button value="table">列表</a-radio-button>
      </a-radio-group>
    </div>
    <div
      v-if="selectedRowKeys.length"
      class="batch-bar"
      style="
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 16px;
        background: #fffbe6;
        border: 1px solid #ffe58f;
        border-radius: 6px;
        margin-bottom: 12px;
      "
    >
      <span style="font-weight: 600; font-size: 13px"
        >{{ selectedRowKeys.length }} 项</span
      >
      <a-button size="small" danger @click="batchDelete">批量删除</a-button>
      <a-select
        v-if="statusOptions.length"
        v-model:value="batchStatusValue"
        size="small"
        placeholder="批量改状态"
        style="width: 130px"
        :options="statusOptions"
        @change="batchChangeStatus"
        allowClear
      />
      <a @click="clearSelection" style="font-size: 12px; margin-left: 8px"
        >取消</a
      >
    </div>

    <div v-if="depViewMode === 'kanban'" class="pipeline">
      <div class="pipe-col" v-for="col in columns" :key="col.key">
        <div
          class="col-hdr"
          @click="activeDepCol = activeDepCol === col.key ? null : col.key"
        >
          <span>{{ col.label }}</span
          ><span class="col-cnt">{{ col.items.length }}</span>
        </div>
        <draggable
          v-model="col.items"
          group="deployments"
          :item-key="'_id'"
          :class="[`col-body`, { 'show-col': activeDepCol === col.key }]"
          ghost-class="ghost"
          @change="(evt) => onDragDeploy(evt, col.key)"
        >
          <template #item="{ element: item }">
            <div
              class="dep-card"
              @click="openDetail(item)"
              :class="{ blocked: item.blocked, live: col.key === 'live' }"
            >
              <div class="card-top">
                <span class="card-name">{{ item.customerName }}</span
                ><span class="card-product" v-if="item.product">{{
                  item.product
                }}</span>
              </div>
              <div class="card-people">
                {{
                  Array.isArray(item.deployerName)
                    ? item.deployerName.join("、")
                    : item.deployerName || item.contactName || "--"
                }}
              </div>
              <div class="card-checks">
                <span
                  v-for="t in getDisplayTasks(item)"
                  :key="t.name"
                  class="cc-item"
                  :class="{ done: t.done }"
                  >{{ t.done ? "✓" : "☐" }} {{ t.label }}</span
                >
              </div>
              <div v-if="item.blocked" class="card-reason">
                {{ item.blockReason }}
              </div>
            </div>
          </template>
        </draggable>
      </div>
    </div>

    <!-- Table View -->
    <a-table
      v-if="depViewMode === 'table'"
      :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
      :columns="depTableCols"
      :data-source="savedDeployments"
      :pagination="{ pageSize: 20, showTotal: (t) => '共 ' + t + ' 条' }"
      row-key="_id"
      size="small"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'status'"
          ><a-tag :color="statusColor(record.status)">{{
            statusLabel(record.status)
          }}</a-tag></template
        >
        <template v-if="column.key === 'isPaid'">{{
          record.isPaid ? "收费" : "免费"
        }}</template>
        <template v-if="column.key === 'action'"
          ><a @click="openDetail(record)">详情</a></template
        >
      </template>
    </a-table>

    <!-- Create Modal -->
    <a-modal
      v-model:open="modalVisible"
      title="新建部署"
      @ok="handleCreate"
      width="480px"
    >
      <a-form :model="form" layout="vertical">
        <a-form-item label="客户名称" required
          ><a-auto-complete
            v-model:value="form.customerName"
            placeholder="选择或输入客户名"
            :options="filteredCustomerOptions"
            @search="onDeployCustomerSearch"
        /></a-form-item>
        <a-row :gutter="12"
          ><a-col :span="12">
            <a-form-item label="产品"
              ><a-auto-complete
                v-model:value="form.product"
                placeholder="选择或输入产品"
                :options="productOptions"
            /></a-form-item> </a-col
          ><a-col :span="12">
            <a-form-item label="部署人员"
              ><a-select
                v-model:value="form.deployerName"
                mode="tags"
                placeholder="选择人员"
                :options="deployerOptions"
            /></a-form-item> </a-col
        ></a-row>
        <a-row :gutter="12"
          ><a-col :span="12">
            <a-form-item label="所属支行"
              ><a-select
                v-model:value="form.branch"
                mode="combobox"
                placeholder="选择或输入"
                :options="
                  dictStore.branches.map((b) => ({ value: b, label: b }))
                "
                allow-clear
                show-search
            /></a-form-item> </a-col
          ><a-col :span="12">
            <a-form-item label="是否收费"
              ><a-select v-model:value="form.isPaid"
                ><a-select-option value="1">收费</a-select-option
                ><a-select-option value="0">免费</a-select-option></a-select
              ></a-form-item
            >
          </a-col></a-row
        >
        <a-form-item label="客户对接人"
          ><a-input v-model:value="form.contactName"
        /></a-form-item>
        <a-form-item label="预计上线"
          ><a-date-picker
            v-model:value="form.estimatedGoLive"
            style="width: 100%"
            placeholder="选择日期"
        /></a-form-item>
      </a-form>
    </a-modal>

    <!-- Detail Drawer -->
    <a-drawer
      v-model:open="drawerVisible"
      :title="editingItem.customerName || '部署详情'"
      width="800px"
    >
      <div v-if="editingItem._id" class="drawer-scroll">
        <div class="drawer-cols">
          <!-- Left: Form -->
          <div class="drawer-left">
            <a-form layout="vertical">
              <a-form-item label="客户"
                ><a-auto-complete
                  v-model:value="editingItem.customerName"
                  placeholder="选择或输入客户名"
                  :options="filteredCustomerOptions"
                  @search="onDeployCustomerSearch"
              /></a-form-item>
              <a-form-item label="产品"
                ><a-auto-complete
                  v-model:value="editingItem.product"
                  placeholder="选择或输入产品"
                  :options="productOptions"
              /></a-form-item>
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="客户经理"
                    ><a-input
                      v-model:value="
                        editingItem.customerManager
                      " /></a-form-item></a-col
                ><a-col :span="12"
                  ><a-form-item label="所属支行"
                    ><a-select
                      v-model:value="editingItem.branch"
                      mode="combobox"
                      placeholder="选择或输入"
                      :options="
                        dictStore.branches.map((b) => ({
                          value: b,
                          label: b,
                        }))
                      "
                      allow-clear
                      show-search /></a-form-item></a-col
              ></a-row>
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="是否收费"
                    ><a-select v-model:value="editingItem.isPaid"
                      ><a-select-option value="1">收费</a-select-option
                      ><a-select-option value="0"
                        >免费</a-select-option
                      ></a-select
                    ></a-form-item
                  ></a-col
                ><a-col :span="12"
                  ><a-form-item label="阶段"
                    ><a-select v-model:value="editingItem.status"
                      ><a-select-option value="preparing"
                        >待部署</a-select-option
                      ><a-select-option value="deploying"
                        >部署中</a-select-option
                      ><a-select-option value="testing">测试中</a-select-option
                      ><a-select-option value="live"
                        >已上线</a-select-option
                      ></a-select
                    ></a-form-item
                  ></a-col
                ></a-row
              >
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="部署人员"
                    ><a-select
                      v-model:value="editingItem.deployerName"
                      mode="tags"
                      placeholder="选择人员"
                      :options="deployerOptions" /></a-form-item></a-col
                ><a-col :span="12"
                  ><a-form-item label="对接人"
                    ><a-input
                      v-model:value="
                        editingItem.contactName
                      " /></a-form-item></a-col
              ></a-row>
              <a-form-item label="预计上线"
                ><a-date-picker
                  v-model:value="editingItem.estimatedGoLive"
                  style="width: 100%"
              /></a-form-item>
            </a-form>
          </div>
          <!-- Right: Tasks + Blocked -->
          <div class="drawer-right">
            <div class="chk-section">
              <div class="chk-title">
                部署任务 ({{
                  getDisplayTasks(editingItem).filter((t) => t.done).length
                }}/7)
              </div>
              <div
                class="chk-item"
                v-for="t in getDisplayTasks(editingItem)"
                :key="t.name"
                :class="{ done: t.done }"
                @click="toggleTask(t)"
              >
                <span class="chk-box">{{ t.done ? "✓" : "☐" }}</span>
                <span class="chk-label">{{ t.label }}</span>
                <span v-if="t.optional" class="chk-opt">可选</span>
              </div>
            </div>
            <div style="margin-top: 12px">
              <a-checkbox
                v-model:checked="blockedChecked"
                @change="toggleBlocked"
                >受阻</a-checkbox
              >
            </div>
            <a-form-item
              v-if="blockedChecked"
              label="受阻原因"
              style="margin-top: 8px"
              ><a-textarea v-model:value="editingItem.blockReason" :rows="2"
            /></a-form-item>
          </div>
        </div>
      </div>
      <div
        v-if="editingItem._id"
        style="display: flex; gap: 8px; justify-content: flex-end"
      >
        <a-popconfirm title="确认删除？" @confirm="deleteCurrent">
          <a-button danger>删除</a-button>
        </a-popconfirm>
        <a-button type="primary" @click="saveDetail">保存</a-button>
      </div>
    </a-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from "vue";
import dayjs from "dayjs";
import { message } from "ant-design-vue";
import { PlusOutlined } from "@ant-design/icons-vue";
import draggable from "vuedraggable";

const selectedRowKeys = ref([]);
const selectedRows = ref([]);
const batchStatusValue = ref(undefined);
const statusOptions = [
  { value: "preparing", label: "待部署" },
  { value: "deploying", label: "部署中" },
  { value: "testing", label: "测试中" },
  { value: "live", label: "已上线" },
];
function onSelectChange(keys, rows) {
  selectedRowKeys.value = keys;
  selectedRows.value = rows;
}
function clearSelection() {
  selectedRowKeys.value = [];
  selectedRows.value = [];
  batchStatusValue.value = undefined;
}
async function batchDelete() {
  try {
    await api.deployments.batch({
      ids: selectedRowKeys.value,
      action: "delete",
    });
    message.success("已删除");
    clearSelection();
    fetchDeployments();
  } catch (_) {
    message.error("批量删除失败");
  }
}
async function batchChangeStatus(val) {
  if (!val) return;
  try {
    await api.deployments.batch({
      ids: selectedRowKeys.value,
      action: "status",
      value: val,
    });
    message.success("已更新");
    clearSelection();
    fetchDeployments();
  } catch (_) {
    message.error("批量更新失败");
  }
}
import api from "../api";
import { extractData } from "../api/helpers";
import { useDictStore } from "../stores/useDict";

const dictStore = useDictStore();

const searchText = ref("");
const activeDepCol = ref(null);
const depViewMode = ref("kanban");
const depTableCols = [
  { title: "客户名称", dataIndex: "customerName", width: 160 },
  { title: "产品", dataIndex: "product", width: 100 },
  { title: "客户经理", dataIndex: "customerManager", width: 80 },
  { title: "所属支行", dataIndex: "branch", width: 130 },
  { title: "阶段", key: "status", width: 80 },
  { title: "是否收费", key: "isPaid", width: 70 },
  { title: "操作", key: "action", width: 60 },
];
const deployerOptions = ref([]);
const productOptions = ref([]);
const customerOptions = ref([]);
const customerOptionsAll = ref([]);
const filteredCustomerOptions = ref([]);
function onDeployCustomerSearch(val) {
  if (!val || !val.trim()) {
    filteredCustomerOptions.value = customerOptionsAll.value.slice(0, 50);
    return;
  }
  const lower = val.toLowerCase();
  filteredCustomerOptions.value = customerOptionsAll.value
    .filter((o) => o.value.toLowerCase().includes(lower))
    .slice(0, 20);
}
const modalVisible = ref(false);
const drawerVisible = ref(false);
const editingItem = ref({});
const blockedChecked = ref(false);
const savedDeployments = ref([]);

const form = reactive({
  customerName: "",
  product: "",
  deployerName: [],
  branch: "",
  isPaid: "0",
  contactName: "",
  estimatedGoLive: "",
});

const taskDefaults = [
  { name: "system_deploy", label: "系统部署", done: false },
  { name: "control_install", label: "控件安装", done: false },
  { name: "training", label: "培训", done: false },
  { name: "erp", label: "ERP对接", done: false, optional: true },
  { name: "bank_access", label: "服务接入", done: false, optional: true },
  { name: "bank_test", label: "服务测试", done: false, optional: true },
  { name: "payment", label: "支付转账", done: false, optional: true },
];

const columns = reactive([
  { key: "preparing", label: "待部署", color: "#9ca3af", items: [] },
  { key: "deploying", label: "部署中", color: "#2563eb", items: [] },
  { key: "testing", label: "测试中", color: "#7c3aed", items: [] },
  { key: "live", label: "已上线", color: "#16a34a", items: [] },
]);

function statusColor(s) {
  return (
    {
      preparing: "default",
      deploying: "blue",
      testing: "purple",
      live: "green",
    }[s] || "default"
  );
}
function statusLabel(s) {
  return (
    {
      preparing: "待部署",
      deploying: "部署中",
      testing: "测试中",
      live: "已上线",
    }[s] || s
  );
}

function doneCount(item) {
  return item.tasks ? item.tasks.filter((t) => t.done).length : 0;
}
function progress(item) {
  return item.tasks ? Math.round((doneCount(item) / 7) * 100) : 0;
}
function getDisplayTasks(item) {
  // Merge actual tasks into the default template to ensure all 7 are shown
  const actual = item.tasks || [];
  return taskDefaults.map((dt) => {
    const found = actual.find(
      (a) => a.name === dt.name || a.label === dt.label,
    );
    return found ? { ...dt, done: found.done || false } : dt;
  });
}

function groupByStatus(list) {
  columns.forEach((c) => (c.items = []));
  list.forEach((item) => {
    const c = columns.find((x) => x.key === item.status);
    if (c) c.items.push(item);
  });
}

async function fetchDeployments() {
  try {
    const res = await api.deployments.list({ page: 1, limit: 200 });
    const data = extractData(res);
    savedDeployments.value = data;
    groupByStatus(data);
  } catch (e) {
    message.error("加载失败");
  }
}

function openDetail(item) {
  editingItem.value = { ...item, isPaid: item.isPaid ? "1" : "0" };
  if (editingItem.value.estimatedGoLive)
    editingItem.value.estimatedGoLive = dayjs(
      editingItem.value.estimatedGoLive,
    );
  if (!editingItem.value.tasks)
    editingItem.value.tasks = JSON.parse(JSON.stringify(taskDefaults));
  blockedChecked.value = !!item.blocked;
  drawerVisible.value = true;
}

async function saveDetail() {
  try {
    const item = editingItem.value;
    // If changing to live, use goLive endpoint (creates OpsCustomer)
    if (item.status === "live") {
      try {
        await api.deployments.goLive(item._id);
        message.success("已标记上线，存量管理中已创建记录");
      } catch (e) {
        const msg = e.response?.data?.message || "上线失败";
        message.error(msg);
        return; // don't close drawer on error
      }
    } else {
      await api.deployments.update(item._id, {
        customerName: item.customerName,
        customerManager: item.customerManager,
        branch: item.branch,
        isPaid: item.isPaid === "1" || item.isPaid === true,
        product: item.product,
        status: item.status,
        deployerName: item.deployerName,
        contactName: item.contactName,
        estimatedGoLive:
          item.estimatedGoLive?.toISOString?.() || item.estimatedGoLive,
        blockReason: item.blockReason,
        tasks: item.tasks,
        blocked: item.blocked,
      });
      message.success("已保存");
    }
    drawerVisible.value = false;
    await fetchDeployments();
  } catch (e) {
    message.error("保存失败");
  }
}

async function deleteCurrent() {
  try {
    await api.deployments.delete(editingItem.value._id);
    message.success("已删除");
    drawerVisible.value = false;
    await fetchDeployments();
  } catch (e) {
    message.error("删除失败");
  }
}

async function onDragDeploy(evt, newStatus) {
  if (evt.added) {
    const item = evt.added.element;
    const prevStatus = item.status;
    item.status = newStatus;
    try {
      if (newStatus === "live") {
        await api.deployments.goLive(item._id);
        message.success("已上线，存量管理已创建记录");
      } else {
        await api.deployments.update(item._id, { status: newStatus });
      }
      await fetchDeployments();
    } catch (e) {
      item.status = prevStatus; // revert on failure
      message.error(e.response?.data?.message || "操作失败");
    }
  }
}

async function toggleTask(displayTask) {
  // Find and toggle the actual task in editingItem.tasks (not the display copy)
  if (!editingItem.value.tasks)
    editingItem.value.tasks = JSON.parse(JSON.stringify(taskDefaults));
  const real = editingItem.value.tasks.find((t) => t.name === displayTask.name);
  if (real) {
    real.done = !real.done;
    real.doneAt = real.done ? new Date().toISOString() : null;
  } else {
    editingItem.value.tasks.push({
      name: displayTask.name,
      label: displayTask.label,
      done: true,
      doneAt: new Date().toISOString(),
    });
  }
  try {
    await api.deployments.update(editingItem.value._id, {
      tasks: editingItem.value.tasks,
    });
  } catch (e) {}
}

async function toggleBlocked() {
  editingItem.value.blocked = blockedChecked.value;
  try {
    await api.deployments.update(editingItem.value._id, {
      blocked: blockedChecked.value,
    });
  } catch (e) {
    message.error("操作失败");
  }
}

async function goLive() {
  try {
    await api.deployments.goLive(editingItem.value._id);
    message.success("已标记上线");
    drawerVisible.value = false;
    await fetchDeployments();
  } catch (e) {
    message.error("操作失败");
  }
}

function openCreateModal() {
  Object.assign(form, {
    customerName: "",
    product: "",
    deployerName: [],
    branch: "",
    isPaid: "0",
    contactName: "",
    estimatedGoLive: "",
  });
  modalVisible.value = true;
}
async function handleCreate() {
  if (!form.customerName) {
    message.warning("请填写客户名称");
    return;
  }
  try {
    const fmt = (d) => d?.format?.("YYYY-MM-DD") || d || "";
    await api.deployments.create({
      ...form,
      estimatedGoLive: fmt(form.estimatedGoLive),
      status: "preparing",
      tasks: JSON.parse(JSON.stringify(taskDefaults)),
    });
    message.success("创建成功");
    modalVisible.value = false;
    Object.assign(form, {
      customerName: "",
      product: "",
      deployerName: [],
      branch: "",
      isPaid: "0",
      contactName: "",
      estimatedGoLive: "",
    });
    await fetchDeployments();
  } catch (e) {
    message.error("创建失败");
  }
}

onMounted(() => {
  dictStore.fetchDict();
  fetchDeployments();
  fetchOptions();
});

async function fetchOptions() {
  try {
    const u = await api.users.list();
    deployerOptions.value = extractData(u).map((x) => ({
      value: x.name,
      label: x.name,
    }));
  } catch (e) {
    /* ignore */
  }
  try {
    await dictStore.fetchDict();
    productOptions.value = (dictStore.products || []).map((p) => ({
      value: p,
      label: p,
    }));
  } catch (e) {
    /* ignore */
  }
  try {
    const [c1, c2, c3] = await Promise.all([
      api.customers.list({ limit: 1000 }),
      api.ops.list({ limit: 1000 }),
      api.deployments.list({ limit: 1000 }),
    ]);
    const names = new Set();
    [extractData(c1), extractData(c2), extractData(c3)].forEach((arr) =>
      arr.forEach((x) => {
        if (x.name) names.add(x.name);
        if (x.customerName) names.add(x.customerName);
      }),
    );
    customerOptions.value = [...names].map((n) => ({ value: n, label: n }));
    customerOptionsAll.value = customerOptions.value;
    filteredCustomerOptions.value = customerOptionsAll.value.slice(0, 50);
  } catch (e) {
    /* ignore */
  }
}
</script>

<style scoped>
.dep-page {
  max-width: 100%;
}
.action-bar {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 16px;
  padding: 10px 16px;
  background: #fff;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}
.pipeline {
  display: flex;
  gap: 12px;
  height: calc(100vh - 150px);
}
.pipe-col {
  flex: 1;
  min-width: 240px;
  background: #f5f6fa;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.col-hdr {
  padding: 12px 14px;
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  background: var(--color-bg-alt);
  border-radius: var(--radius) var(--radius) 0 0;
  border-bottom: 1px solid var(--color-border);
}
.col-cnt {
  font-size: 11px;
  color: #6b7280;
  background: #e5e7eb;
  padding: 1px 8px;
  border-radius: 10px;
}
.col-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
}
.col-body::-webkit-scrollbar {
  width: 4px;
}
.col-body::-webkit-scrollbar-thumb {
  background: #94a3b8;
  border-radius: 2px;
}
.empty-col {
  text-align: center;
  color: #9ca3af;
  font-size: 12px;
  padding: 40px 0;
}

.dep-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.dep-card:hover {
  border-color: #1a3d7c;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.dep-card.blocked {
  border-color: #fecaca;
  background: #fffbfb;
}
.dep-card.live {
  opacity: 0.65;
  background: #f9fafb;
  border-style: dashed;
}
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.card-name {
  font-size: 14px;
  font-weight: 600;
}
.card-product {
  font-size: 10px;
  color: #1a3d7c;
  background: #e8eff9;
  padding: 2px 6px;
  border-radius: 3px;
}
.card-people {
  font-size: 11px;
  color: #6b7280;
  margin-bottom: 6px;
}
.card-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
}
.cc-item {
  font-size: 11px;
  color: #6b7280;
  white-space: nowrap;
}
.cc-item.done {
  color: #16a34a;
}
.card-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}
.prog-bar {
  flex: 1;
  height: 4px;
  background: #e5e7eb;
  border-radius: 2px;
  overflow: hidden;
}
.prog-fill {
  height: 100%;
  background: #2563eb;
  border-radius: 2px;
  transition: width 0.3s;
}
.prog-text {
  font-size: 10px;
  color: #6b7280;
}
.card-reason {
  font-size: 11px;
  color: #dc2626;
  margin-top: 6px;
  padding: 4px 6px;
  background: #fef2f2;
  border-radius: 4px;
}

.info-view {
  padding: 8px 0;
}
.info-row {
  display: flex;
  padding: 8px 0;
  border-bottom: 1px solid #f3f4f6;
  font-size: 13px;
}
.info-lbl {
  width: 80px;
  color: #6b7280;
  flex-shrink: 0;
}
.info-val {
  color: #1a1a2e;
  flex: 1;
}
.chk-section {
  margin-top: 20px;
}
.chk-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}
.chk-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  cursor: pointer;
  font-size: 13px;
}
.chk-item:hover {
  background: #f9fafb;
  border-radius: 4px;
}
.chk-item.done .chk-label {
  color: #16a34a;
}
.chk-box {
  font-size: 14px;
  flex-shrink: 0;
}
.chk-label {
  color: #6b7280;
  flex: 1;
}
.chk-opt {
  font-size: 10px;
  color: #9ca3af;
  background: #f3f4f6;
  padding: 1px 4px;
  border-radius: 2px;
}
</style>
