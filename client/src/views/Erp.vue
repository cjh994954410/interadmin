<template>
  <div class="erp-page">
    <div class="action-bar">
      <a-button type="primary" @click="openCreateModal"
        ><plus-outlined /> 新增ERP</a-button
      >
      <a-input-search
        v-model:value="searchText"
        placeholder="搜索ERP..."
        style="width: 200px"
        allow-clear
      />
      <a-radio-group v-model:value="viewMode" button-style="solid" size="small">
        <a-radio-button value="card">卡片</a-radio-button>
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

    <!-- Card View -->
    <div v-if="viewMode === 'card'" class="card-grid">
      <div
        v-for="item in filteredErpList"
        :key="item._id"
        class="erp-card"
        @click="openDetail(item)"
      >
        <div class="erp-card-top">
          <span class="erp-vendor">{{ item.vendor }}</span>
          <a-tag :color="statusColor(item.status)" size="small">{{
            statusLabel(item.status)
          }}</a-tag>
        </div>
        <div class="erp-card-info">
          <span>{{ item.version || "--" }}</span>
          <span>{{ item.owner?.name || item.owner || "--" }}</span>
        </div>
        <div class="erp-card-footer">
          <span>客户 {{ (item.customers || []).length }}个</span>
          <span>API {{ (item.apis || []).length }}个</span>
        </div>
      </div>
    </div>

    <!-- Table View -->
    <a-table
      v-if="viewMode === 'table'"
      :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
      :columns="tableColumns"
      :data-source="filteredErpList"
      :pagination="{
        pageSize: 20,
        total: erpPage.total,
        showTotal: (t) => '共 ' + t + ' 条',
      }"
      row-key="_id"
      size="small"
      @row-click="openDetail"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'customers'"
          ><a-tag v-for="c in record.customers" :key="c.name" size="small">{{
            c.name
          }}</a-tag></template
        >
        <template v-if="column.key === 'apis'"
          ><a-tag
            v-for="a in record.apis"
            :key="a.name"
            size="small"
            :color="apiColor(a.status)"
            >{{ a.label }}</a-tag
          ></template
        >
        <template v-if="column.key === 'status'"
          ><a-tag :color="statusColor(record.status)">{{
            statusLabel(record.status)
          }}</a-tag></template
        >
        <template v-if="column.key === 'owner'">{{
          record.owner?.name || record.owner || "--"
        }}</template>
        <template v-if="column.key === 'action'"
          ><a @click.stop="openDetail(record)">详情</a></template
        >
      </template>
    </a-table>

    <!-- Create/Edit Modal -->
    <a-modal
      v-model:open="modalVisible"
      :title="editingId ? '编辑ERP' : '新增ERP'"
      @ok="handleSave"
      width="520px"
    >
      <a-form layout="vertical">
        <a-row :gutter="12"
          ><a-col :span="12"
            ><a-form-item label="ERP厂商" required
              ><a-select
                v-model:value="form.vendor"
                mode="combobox"
                placeholder="选择或输入"
                :options="
                  dictStore.erpVendors.map((v) => ({ value: v, label: v }))
                "
                allow-clear
                show-search /></a-form-item></a-col
          ><a-col :span="12"
            ><a-form-item label="版本"
              ><a-input v-model:value="form.version" /></a-form-item></a-col
        ></a-row>
        <a-row :gutter="12"
          ><a-col :span="12"
            ><a-form-item label="状态"
              ><a-select v-model:value="form.status"
                ><a-select-option value="done">已完成</a-select-option
                ><a-select-option value="progress">开发中</a-select-option
                ><a-select-option value="blocked"
                  >受阻</a-select-option
                ></a-select
              ></a-form-item
            ></a-col
          ><a-col :span="12"
            ><a-form-item label="对接人"
              ><a-select
                v-model:value="form.owner"
                mode="combobox"
                placeholder="选择或输入"
                :options="personOptions"
                allow-clear
                show-search /></a-form-item></a-col
        ></a-row>
        <a-form-item label="技术备注"
          ><a-textarea v-model:value="form.techNotes" :rows="2"
        /></a-form-item>
        <div class="info-sect">对接客户</div>
        <a-form-item
          ><a-select
            mode="tags"
            v-model:value="form.customerNames"
            placeholder="输入客户名回车添加"
            :options="customerNameOptions"
        /></a-form-item>
        <div class="info-sect">API功能</div>
        <a-form-item>
          <a-checkbox-group
            v-model:value="form.apiNames"
            style="display: flex; flex-wrap: wrap; gap: 8px 16px"
          >
            <a-checkbox v-for="a in apiNameOptions" :key="a" :value="a">{{
              a
            }}</a-checkbox>
          </a-checkbox-group>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- Detail Drawer -->
    <a-drawer
      v-model:open="drawerVisible"
      :title="editingItem.vendor || 'ERP详情'"
      width="580px"
    >
      <div v-if="editingItem._id" class="drawer-scroll">
        <a-form layout="vertical" style="margin-top: 8px">
          <div class="info-sect">基本信息</div>
          <a-row :gutter="12"
            ><a-col :span="12"
              ><a-form-item label="ERP厂商"
                ><a-select
                  v-model:value="editingItem.vendor"
                  mode="combobox"
                  placeholder="选择或输入"
                  :options="
                    dictStore.erpVendors.map((v) => ({ value: v, label: v }))
                  "
                  allow-clear
                  show-search /></a-form-item></a-col
            ><a-col :span="12"
              ><a-form-item label="版本"
                ><a-input
                  v-model:value="editingItem.version" /></a-form-item></a-col
          ></a-row>
          <a-row :gutter="12"
            ><a-col :span="12"
              ><a-form-item label="状态"
                ><a-select v-model:value="editingItem.status"
                  ><a-select-option value="done">已完成</a-select-option
                  ><a-select-option value="progress">开发中</a-select-option
                  ><a-select-option value="blocked"
                    >受阻</a-select-option
                  ></a-select
                ></a-form-item
              ></a-col
            ><a-col :span="12"
              ><a-form-item label="对接人"
                ><a-select
                  v-model:value="editingItem.owner"
                  mode="combobox"
                  placeholder="选择或输入"
                  :options="personOptions"
                  allow-clear
                  show-search /></a-form-item></a-col
          ></a-row>
          <a-form-item label="技术备注"
            ><a-textarea v-model:value="editingItem.techNotes" :rows="2"
          /></a-form-item>

          <div class="info-sect" style="margin-top: 16px">API功能</div>
          <div
            v-for="(a, i) in editingItem.apis || apisDefault"
            :key="i"
            style="display: flex; align-items: center; gap: 8px; margin: 6px 0"
          >
            <a-input
              v-model:value="a.name"
              size="small"
              placeholder="API名"
              style="width: 130px"
            />
            <a-input
              v-model:value="a.label"
              size="small"
              placeholder="描述"
              style="width: 110px"
            />
            <a-select v-model:value="a.status" size="small" style="width: 100px"
              ><a-select-option value="done">已完成</a-select-option
              ><a-select-option value="testing">测试中</a-select-option
              ><a-select-option value="none">未开始</a-select-option></a-select
            >
            <a-button size="small" danger @click="editingItem.apis.splice(i, 1)"
              >×</a-button
            >
          </div>
          <a-button size="small" @click="addApi" style="margin-top: 6px"
            >+ 添加API</a-button
          >

          <div class="info-sect" style="margin-top: 16px">对接客户</div>
          <div
            v-for="(c, i) in editingItem.customers || []"
            :key="i"
            style="display: flex; align-items: center; gap: 6px; margin: 4px 0"
          >
            <a-input
              v-model:value="c.name"
              size="small"
              placeholder="客户名"
              style="width: 140px"
            />
            <a-input
              v-model:value="c.goLiveDate"
              size="small"
              placeholder="上线日期"
              style="width: 120px"
            />
            <a-select
              v-model:value="c.status"
              size="small"
              style="width: 90px"
              mode="combobox"
              :options="[
                { value: 'normal', label: '正常' },
                { value: 'warning', label: '需关注' },
              ]"
            />
            <a-button
              size="small"
              danger
              @click="editingItem.customers.splice(i, 1)"
              >×</a-button
            >
          </div>
          <a-button size="small" @click="addCustomer" style="margin-top: 6px"
            >+ 添加客户</a-button
          >

          <div class="info-sect" style="margin-top: 16px">版本记录</div>
          <div
            v-for="(v, i) in editingItem.apiVersions || []"
            :key="i"
            style="display: flex; align-items: center; gap: 8px; margin: 6px 0"
          >
            <a-input
              v-model:value="v.version"
              size="small"
              placeholder="版本号"
              style="width: 100px"
            />
            <a-input
              v-model:value="v.date"
              size="small"
              placeholder="日期"
              style="width: 100px"
            />
            <a-input
              v-model:value="v.changes"
              size="small"
              placeholder="变更说明"
              style="width: 200px"
            />
            <a-button
              size="small"
              danger
              @click="editingItem.apiVersions.splice(i, 1)"
              >×</a-button
            >
          </div>
          <a-button size="small" @click="addVersion" style="margin-top: 6px"
            >+ 添加版本</a-button
          >
        </a-form>
      </div>
      <div
        v-if="editingItem._id"
        style="display: flex; gap: 8px; justify-content: flex-end"
      >
        <a-popconfirm title="确认删除？" @confirm="deleteErp"
          ><a-button danger>删除</a-button></a-popconfirm
        >
        <a-button type="primary" @click="saveDetail">保存</a-button>
      </div>
    </a-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { useDictStore } from "../stores/useDict";
const dictStore = useDictStore();
import { message } from "ant-design-vue";
import { PlusOutlined } from "@ant-design/icons-vue";

const selectedRowKeys = ref([]);
const selectedRows = ref([]);
const batchStatusValue = ref(undefined);
const statusOptions = [
  { value: "done", label: "已完成" },
  { value: "progress", label: "开发中" },
  { value: "blocked", label: "受阻" },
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
    await api.erp.batch({ ids: selectedRowKeys.value, action: "delete" });
    message.success("已删除");
    clearSelection();
    fetchErp();
  } catch (_) {
    message.error("批量删除失败");
  }
}
async function batchChangeStatus(val) {
  if (!val) return;
  try {
    await api.erp.batch({
      ids: selectedRowKeys.value,
      action: "status",
      value: val,
    });
    message.success("已更新");
    clearSelection();
    fetchErp();
  } catch (_) {
    message.error("批量更新失败");
  }
}
import api from "../api";
import { extractData, extractPagination } from "../api/helpers";

const erpList = ref([]);
const erpPage = ref({ total: 0 });
const searchText = ref("");
const filteredErpList = computed(() =>
  searchText.value
    ? erpList.value.filter((e) => e.vendor?.includes(searchText.value))
    : erpList.value,
);
const viewMode = ref("card");
const drawerVisible = ref(false);
const modalVisible = ref(false);
const editingItem = ref({});
const editingId = ref(null);

const form = reactive({
  vendor: "",
  version: "",
  status: "progress",
  owner: "",
  techNotes: "",
  customerNames: [],
  apiNames: [],
});
const customerNameOptions = ref([]);
const personOptions = ref([]);
const apiNameOptions = computed(() =>
  dictStore.apiFunctions.length
    ? dictStore.apiFunctions
    : [
        "余额查询",
        "交易明细查询",
        "支付指令提交",
        "电子回单获取",
        "代发工资",
        "资金归集",
      ],
);

const apisDefault = [
  { name: "balanceQuery", label: "余额查询", status: "none" },
  { name: "transactionQuery", label: "交易明细查询", status: "none" },
  { name: "paymentSubmit", label: "支付指令提交", status: "none" },
  { name: "receiptQuery", label: "电子回单获取", status: "none" },
  { name: "payrollSubmit", label: "代发工资", status: "none" },
  { name: "collectionSubmit", label: "资金归集", status: "none" },
];

const tableColumns = [
  { title: "ERP厂商", dataIndex: "vendor", width: 140 },
  { title: "版本", dataIndex: "version", width: 100 },
  { title: "对接客户", key: "customers", width: 180 },
  { title: "API功能", key: "apis", width: 220 },
  { title: "状态", key: "status", width: 80 },
  { title: "对接人", dataIndex: "owner", width: 80 },
  { title: "操作", key: "action", width: 60 },
];
const apiCols = [
  { title: "API名称", dataIndex: "name", width: 140 },
  { title: "描述", dataIndex: "label", width: 120 },
  { title: "状态", key: "apiStatus" },
];

function statusColor(s) {
  return { done: "green", progress: "blue", blocked: "red" }[s] || "default";
}
function statusLabel(s) {
  return { done: "已完成", progress: "开发中", blocked: "受阻" }[s] || s;
}
function apiColor(s) {
  return { done: "green", testing: "orange", none: "default" }[s] || "default";
}
function apiLabel(s) {
  return { done: "已完成", testing: "测试中", none: "未开始" }[s] || s;
}

async function fetchErp() {
  try {
    const r = await api.erp.list({ page: 1, limit: 200 });
    erpList.value = extractData(r);
    const pg = extractPagination(r);
    erpPage.value = { total: pg.total || erpList.value.length };
  } catch (e) {}
}

function openDetail(item) {
  editingItem.value = { ...item };
  if (!editingItem.value.apis)
    editingItem.value.apis = JSON.parse(JSON.stringify(apisDefault));
  if (!editingItem.value.customers) editingItem.value.customers = [];
  if (!editingItem.value.apiVersions) editingItem.value.apiVersions = [];
  drawerVisible.value = true;
}
function addApi() {
  editingItem.value.apis.push({ name: "", label: "", status: "none" });
}
function addCustomer() {
  editingItem.value.customers.push({
    name: "",
    goLiveDate: "",
    status: "normal",
  });
}
function addVersion() {
  editingItem.value.apiVersions.push({ version: "", date: "", changes: "" });
}

function openCreateModal() {
  editingId.value = null;
  Object.assign(form, {
    vendor: "",
    version: "",
    status: "progress",
    owner: "",
    techNotes: "",
    customerNames: [],
    apiNames: [],
  });
  modalVisible.value = true;
}

const apiLabelMap = {
  balanceQuery: "余额查询",
  transactionQuery: "交易明细查询",
  paymentSubmit: "支付指令提交",
  receiptQuery: "电子回单获取",
  payrollSubmit: "代发工资",
  collectionSubmit: "资金归集",
};
const apiNameToKey = Object.fromEntries(
  Object.entries(apiLabelMap).map(([k, v]) => [v, k]),
);

async function handleSave() {
  try {
    const payload = {
      vendor: form.vendor,
      version: form.version,
      status: form.status,
      owner: form.owner,
      techNotes: form.techNotes,
      customers: (form.customerNames || []).map((n) => ({ name: n })),
      apis: (form.apiNames || []).map((n) => ({
        name: apiNameToKey[n] || n,
        label: n,
        status: "none",
      })),
    };
    if (editingId.value) await api.erp.update(editingId.value, payload);
    else await api.erp.create(payload);
    message.success("已保存");
    modalVisible.value = false;
    await fetchErp();
  } catch (e) {
    const msg = e.response?.data?.message || e.message || "保存失败";
    message.error(msg);
  }
}

async function saveDetail() {
  try {
    await api.erp.update(editingItem.value._id, {
      vendor: editingItem.value.vendor,
      version: editingItem.value.version,
      status: editingItem.value.status,
      owner: editingItem.value.owner,
      techNotes: editingItem.value.techNotes,
      apis: editingItem.value.apis,
      customers: editingItem.value.customers,
      apiVersions: editingItem.value.apiVersions,
    });
    message.success("已保存");
    drawerVisible.value = false;
    await fetchErp();
  } catch (e) {
    const msg = e.response?.data?.message || e.message || "保存失败";
    message.error(msg);
  }
}
async function deleteErp() {
  try {
    await api.erp.delete(editingItem.value._id);
    message.success("已删除");
    drawerVisible.value = false;
    await fetchErp();
  } catch (e) {
    const msg = e.response?.data?.message || e.message || "删除失败";
    message.error(msg);
  }
}

onMounted(async () => {
  dictStore.fetchDict();
  fetchErp();
  loadCustomerNames();
  try {
    const u = await api.users.list();
    personOptions.value = extractData(u).map((x) => ({
      value: x.name,
      label: x.name,
    }));
  } catch (e) {}
});

async function loadCustomerNames() {
  try {
    const [c1, c2] = await Promise.all([api.customers.list(), api.ops.list()]);
    const names = new Set();
    [extractData(c1), extractData(c2)].forEach((arr) =>
      arr.forEach((x) => {
        if (x.name) names.add(x.name);
        if (x.customerName) names.add(x.customerName);
      }),
    );
    customerNameOptions.value = [...names].map((n) => ({ value: n, label: n }));
  } catch (e) {
    /* ignore */
  }
}
</script>

<style scoped>
.erp-page {
  max-width: 100%;
}
.action-bar {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 16px;
  padding: 10px 16px;
  background: var(--color-surface);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
}
.info-sect {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 8px;
  padding-bottom: 4px;
  border-bottom: 1px solid #e5e7eb;
}
.info-row {
  display: flex;
  padding: 7px 0;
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
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.erp-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
  cursor: pointer;
  transition: all var(--duration-fast);
}
.erp-card:hover {
  box-shadow: var(--shadow-md);
  border-color: var(--color-brand);
}
.erp-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-3);
}
.erp-vendor {
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
}
.erp-card-info {
  display: flex;
  justify-content: space-between;
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  margin-bottom: var(--space-3);
}
.erp-card-footer {
  display: flex;
  justify-content: space-between;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border-light);
}
</style>
