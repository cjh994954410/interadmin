<template>
  <div class="mat-page">
    <div class="action-bar">
      <a-button type="primary" @click="openCreateModal"
        ><plus-outlined /> 新增物料</a-button
      >
      <a-input-search
        v-model:value="searchText"
        placeholder="搜索物料..."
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
        v-for="item in filteredData"
        :key="item._id"
        class="mat-card"
        @click="openDetail(item)"
      >
        <div class="mat-card-top">
          <span class="mat-code">{{ item.code }}</span>
          <a-tag :color="statusColor(item.status)" size="small">{{
            statusLabel(item.status)
          }}</a-tag>
        </div>
        <div class="mat-name">{{ item.name }}</div>
        <div class="mat-info">
          <span>{{ item.type || "--" }}</span>
          <span>{{ item.accountInfo?.slice(0, 15) || "--" }}</span>
        </div>
        <div class="mat-footer">
          <span
            v-if="
              item.borrowRecords?.[item.borrowRecords.length - 1]
                ?.customerName &&
              !item.borrowRecords[item.borrowRecords.length - 1].returnedAt
            "
            style="color: #2563eb"
            >借出:
            {{
              item.borrowRecords[item.borrowRecords.length - 1].customerName
            }}</span
          >
          <span v-else-if="item.status === 'available'" style="color: #10b981"
            >库中可用</span
          >
          <span v-else style="color: #94a3b8">{{
            statusLabel(item.status)
          }}</span>
          <span>{{ (item.attachments || []).length }}个</span>
        </div>
      </div>
    </div>

    <!-- Table View -->
    <a-table
      v-if="viewMode === 'table'"
      :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
      :columns="tableColumns"
      :data-source="filteredData"
      :pagination="{
        pageSize: 20,
        total: matPage.total,
        showTotal: (t) => '共 ' + t + ' 条',
      }"
      row-key="_id"
      size="small"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'status'"
          ><a-tag :color="statusColor(record.status)">{{
            statusLabel(record.status)
          }}</a-tag></template
        >
        <template v-if="column.key === 'attachments'"
          ><span v-if="record.attachments?.length"
            >{{ record.attachments.length }}个</span
          ><span v-else style="color: #94a3b8">--</span></template
        >
        <template v-if="column.key === 'borrow'"
          ><span
            v-if="
              record.borrowRecords?.[record.borrowRecords.length - 1]
                ?.customerName &&
              !record.borrowRecords[record.borrowRecords.length - 1].returnedAt
            "
            >{{
              record.borrowRecords[record.borrowRecords.length - 1].customerName
            }}</span
          ><span
            v-else-if="record.status === 'available'"
            style="color: #94a3b8"
            >库中</span
          ><span v-else style="color: #94a3b8">{{
            statusLabel(record.status)
          }}</span></template
        >
        <template v-if="column.key === 'returnDate'">
          <span :style="{ color: isOverdue(record) ? '#dc2626' : '#6b7280' }">{{
            record.borrowRecords?.[record.borrowRecords.length - 1]
              ?.expectedReturn || "--"
          }}</span>
        </template>
        <template v-if="column.key === 'action'">
          <a @click="openDetail(record)">详情</a>
          <a-divider type="vertical" />
          <a
            v-if="record.status === 'inuse'"
            @click="returnMaterialDirect(record)"
            >归还</a
          >
          <a v-else @click="openBorrowModalFor(record)">借出</a>
          <a-divider type="vertical" />
          <a-popconfirm title="确认删除？" @confirm="deleteMaterial(record._id)"
            ><a style="color: #dc2626">删除</a></a-popconfirm
          >
        </template>
      </template>
    </a-table>

    <!-- Create Modal -->
    <a-modal
      v-model:open="modalVisible"
      title="新增物料"
      @ok="handleCreate"
      width="520px"
    >
      <a-form layout="vertical">
        <a-form-item label="物料编号"
          ><a-input v-model:value="form.code" placeholder="如 ERP-UAT-001"
        /></a-form-item>
        <a-row :gutter="12"
          ><a-col :span="12"
            ><a-form-item label="物料名称"
              ><a-input v-model:value="form.name" /></a-form-item></a-col
          ><a-col :span="12"
            ><a-form-item label="类型"
              ><a-select v-model:value="form.type"
                ><a-select-option value="General">General</a-select-option
                ><a-select-option value="Integration">Integration</a-select-option
                ><a-select-option value="Partner Integration"
                  >Partner Integration</a-select-option
                ></a-select
              ></a-form-item
            ></a-col
          ></a-row
        >
        <a-form-item label="测试账号"
          ><a-input v-model:value="form.accountInfo" placeholder="账号 / 密码"
        /></a-form-item>
        <a-form-item label="秘钥/口令"
          ><a-input v-model:value="form.secretInfo" placeholder="仅管理员可见"
        /></a-form-item>
        <a-form-item label="状态"
          ><a-select v-model:value="form.status"
            ><a-select-option value="available">可用</a-select-option
            ><a-select-option value="inuse">使用中</a-select-option
            ><a-select-option value="expired">已过期</a-select-option></a-select
          ></a-form-item
        >
        <a-form-item label="备注"
          ><a-textarea v-model:value="form.description" :rows="2"
        /></a-form-item>
        <a-form-item label="附件">
          <a-upload
            :before-upload="
              (f) => {
                form.file = f;
                return false;
              }
            "
            :show-upload-list="true"
            accept="*"
          >
            <a-button><upload-outlined /> 选择文件</a-button>
          </a-upload>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- Detail Drawer -->
    <a-drawer
      v-model:open="drawerVisible"
      :title="editingItem.name || editingItem.code || '物料详情'"
      width="500px"
    >
      <div v-if="editingItem._id" class="drawer-scroll">
        <a-form layout="vertical">
          <a-form-item label="编号"
            ><a-input v-model:value="editingItem.code"
          /></a-form-item>
          <a-row :gutter="12"
            ><a-col :span="12"
              ><a-form-item label="名称"
                ><a-input
                  v-model:value="editingItem.name" /></a-form-item></a-col
            ><a-col :span="12"
              ><a-form-item label="类型"
                ><a-select v-model:value="editingItem.type"
                  ><a-select-option value="InterAdmin">InterAdmin</a-select-option
                  ><a-select-option value="Integration">Integration</a-select-option
                  ><a-select-option value="Partner Integration"
                    >Partner Integration</a-select-option
                  ></a-select
                ></a-form-item
              ></a-col
            ></a-row
          >
          <a-form-item label="测试账号"
            ><a-input v-model:value="editingItem.accountInfo"
          /></a-form-item>
          <a-form-item label="秘钥/口令"
            ><a-input v-model:value="editingItem.secretInfo"
          /></a-form-item>
          <a-row :gutter="12"
            ><a-col :span="12"
              ><a-form-item label="状态"
                ><a-select v-model:value="editingItem.status"
                  ><a-select-option value="available">可用</a-select-option
                  ><a-select-option value="inuse">使用中</a-select-option
                  ><a-select-option value="expired"
                    >已过期</a-select-option
                  ></a-select
                ></a-form-item
              ></a-col
            ></a-row
          >
          <a-form-item label="备注"
            ><a-textarea v-model:value="editingItem.description" :rows="2"
          /></a-form-item>
        </a-form>

        <!-- Borrow info -->
        <div class="info-sect" style="margin-top: 16px">当前借出</div>
        <div
          v-if="
            editingItem.borrowRecords?.[editingItem.borrowRecords.length - 1]
              ?.customerName &&
            !editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
              .returnedAt
          "
          style="
            padding: 8px 12px;
            background: #f0f5ff;
            border-radius: 6px;
            margin-top: 8px;
          "
        >
          <div
            style="
              display: flex;
              justify-content: space-between;
              align-items: center;
            "
          >
            <span style="font-weight: 600; font-size: 13px; color: #1a3d7c">
              {{
                editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
                  .customerName
              }}
            </span>
            <a-button size="small" @click="openBorrowModalFor(editingItem)"
              >更换</a-button
            >
          </div>
          <div style="font-size: 12px; color: #64748b; margin-top: 4px">
            借出人:
            {{
              editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
                .borrowedBy || "--"
            }}
            &nbsp;|&nbsp; 借出日期:
            {{
              editingItem.borrowRecords[
                editingItem.borrowRecords.length - 1
              ].borrowedAt?.slice(0, 10) || "--"
            }}
            &nbsp;|&nbsp; 预计归还:
            {{
              editingItem.borrowRecords[
                editingItem.borrowRecords.length - 1
              ].expectedReturn?.slice(0, 10) || "--"
            }}
          </div>
        </div>
        <div v-else style="color: #94a3b8; font-size: 12px; margin-top: 4px">
          未借出
        </div>
        <div class="info-sect" style="margin-top: 16px">
          附件 ({{ (editingItem.attachments || []).length }})
        </div>
        <div v-if="editingItem.attachments?.length" class="attach-list">
          <div
            class="attach-row"
            v-for="(a, i) in editingItem.attachments"
            :key="i"
          >
            <span>📄 {{ a.name }}</span>
            <span style="font-size: 11px; color: #64748b"
              >{{ (a.size / 1024).toFixed(1) }}KB</span
            >
            <a v-if="a.url" :href="a.url" download style="font-size: 12px"
              >下载</a
            >
            <a-popconfirm title="确认删除？" @confirm="removeAttachment(i)"
              ><a style="color: #dc2626; font-size: 12px; margin-left: 8px"
                >删除</a
              ></a-popconfirm
            >
          </div>
        </div>
        <div v-else style="font-size: 12px; color: #64748b; padding: 8px 0">
          暂无附件
        </div>
        <a-upload
          :before-upload="handleDrawerUpload"
          :show-upload-list="false"
          accept="*"
          multiple
          style="margin-top: 4px"
        >
          <a-button size="small">上传附件</a-button>
        </a-upload>
        <div
          v-if="
            editingItem.borrowRecords?.[editingItem.borrowRecords.length - 1]
              ?.customerName
          "
        >
          <div class="info-row">
            <span class="info-lbl">借给</span
            ><span class="info-val">{{
              editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
                .customerName
            }}</span>
          </div>
          <div class="info-row">
            <span class="info-lbl">借出人</span
            ><span class="info-val">{{
              editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
                .borrowedBy
            }}</span>
          </div>
          <div class="info-row">
            <span class="info-lbl">借出日期</span
            ><span class="info-val">{{
              editingItem.borrowRecords[
                editingItem.borrowRecords.length - 1
              ].borrowedAt?.slice(0, 10) ||
              editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
                .borrowDate
            }}</span>
          </div>
          <div class="info-row">
            <span class="info-lbl">预计归还</span
            ><span
              class="info-val"
              :style="{
                color: isOverdue(editingItem) ? '#dc2626' : 'inherit',
              }"
              >{{
                editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
                  .expectedReturn ||
                editingItem.borrowRecords[editingItem.borrowRecords.length - 1]
                  .borrowReturnDate
              }}</span
            >
          </div>
          <a-button
            v-if="editingItem.status === 'inuse'"
            block
            @click="returnMaterial"
            style="margin-top: 12px"
            >登记归还</a-button
          >
        </div>
        <div v-else style="font-size: 12px; color: #64748b; padding: 8px 0">
          当前在库，未被借出
        </div>
        <a-button
          v-if="editingItem.status !== 'inuse'"
          block
          @click="borrowVisible = true"
          style="margin-top: 8px"
          >登记借出</a-button
        >

        <!-- Borrow history -->
        <div class="info-sect" style="margin-top: 16px">借出记录</div>
        <a-timeline style="margin-top: 8px">
          <a-timeline-item
            v-for="(r, i) in editingItem.borrowRecords || []"
            :key="i"
          >
            <div style="font-size: 12px">
              {{ r.customerName }} ·
              {{ r.borrowedAt?.slice(0, 10) || r.borrowDate }} →
              {{ r.returnedAt?.slice(0, 10) || r.returnDate || "未归还" }}
            </div>
            <div style="font-size: 11px; color: #6b7280">
              {{ r.reason || "" }}
            </div>
          </a-timeline-item>
        </a-timeline>
        <div
          v-if="!(editingItem.borrowRecords || []).length"
          style="font-size: 12px; color: #94a3b8"
        >
          暂无
        </div>
      </div>
      <div
        v-if="editingItem._id"
        style="display: flex; gap: 8px; justify-content: flex-end"
      >
        <a-button danger @click="deleteMaterial(editingItem._id)"
          >删除</a-button
        >
        <a-button type="primary" @click="saveDetail">保存</a-button>
      </div>
    </a-drawer>

    <!-- Borrow Modal -->
    <a-modal
      v-model:open="borrowVisible"
      title="登记借出"
      @ok="handleBorrow"
      width="420px"
    >
      <a-form layout="vertical">
        <a-form-item label="客户名称" required>
          <a-auto-complete
            v-model:value="borrowForm.customerName"
            placeholder="选择或输入客户"
            :options="filteredCustomerOptions"
            @search="onMatCustomerSearch"
            style="width: 100%"
          />
        </a-form-item>
        <a-form-item label="对接人"
          ><a-select
            v-model:value="borrowForm.contactName"
            mode="combobox"
            placeholder="选择或输入"
            :options="personOptions"
            allow-clear
            show-search
        /></a-form-item>
        <a-form-item label="借出原因" required
          ><a-input v-model:value="borrowForm.reason"
        /></a-form-item>
        <a-form-item label="预计归还"
          ><a-date-picker
            v-model:value="borrowForm.expectedReturn"
            style="width: 100%"
            placeholder="选择日期"
        /></a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { message } from "ant-design-vue";
import { PlusOutlined, UploadOutlined } from "@ant-design/icons-vue";

const selectedRowKeys = ref([]);
const selectedRows = ref([]);
const batchStatusValue = ref(undefined);
const statusOptions = [
  { value: "available", label: "可用" },
  { value: "inuse", label: "使用中" },
  { value: "expired", label: "已过期" },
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
    await api.materials.batch({ ids: selectedRowKeys.value, action: "delete" });
    message.success("已删除");
    clearSelection();
    fetchMaterials();
  } catch (_) {
    message.error("批量删除失败");
  }
}
async function batchChangeStatus(val) {
  if (!val) return;
  try {
    await api.materials.batch({
      ids: selectedRowKeys.value,
      action: "status",
      value: val,
    });
    message.success("已更新");
    clearSelection();
    fetchMaterials();
  } catch (_) {
    message.error("批量更新失败");
  }
}
import api from "../api";
import { extractData, extractPagination } from "../api/helpers";

const searchText = ref("");
const viewMode = ref("card");
const modalVisible = ref(false);
const drawerVisible = ref(false);
const borrowVisible = ref(false);
const editingItem = ref({});
const materialsData = ref([]);
const customerOptions = ref([]);
const customerOptionsAll = ref([]);
const filteredCustomerOptions = ref([]);
function onMatCustomerSearch(val) {
  if (!val || !val.trim()) {
    filteredCustomerOptions.value = customerOptionsAll.value.slice(0, 50);
    return;
  }
  const lower = val.toLowerCase();
  filteredCustomerOptions.value = customerOptionsAll.value
    .filter((o) => o.value.toLowerCase().includes(lower))
    .slice(0, 20);
}

const form = reactive({
  code: "",
  name: "",
  type: "",
  accountInfo: "",
  secretInfo: "",
  status: "available",
  description: "",
});
const borrowForm = reactive({
  customerName: "",
  contactName: "",
  reason: "",
  expectedReturn: "",
});

const tableColumns = [
  { title: "编号", dataIndex: "code", width: 130 },
  { title: "名称", dataIndex: "name", width: 150 },
  { title: "类型", dataIndex: "type", width: 110 },
  { title: "测试账号", dataIndex: "accountInfo", width: 130 },
  { title: "附件", key: "attachments", width: 70 },
  { title: "状态", key: "status", width: 80 },
  { title: "借给客户", key: "borrow", width: 120 },
  { title: "预计归还", key: "returnDate", width: 100 },
  { title: "操作", key: "action", width: 100 },
];

const filteredData = computed(() => {
  if (!searchText.value) return materialsData.value;
  return materialsData.value.filter(
    (m) =>
      m.name?.toLowerCase().includes(searchText.value.toLowerCase()) ||
      m.code?.toLowerCase().includes(searchText.value.toLowerCase()),
  );
});

function statusColor(s) {
  return { available: "green", inuse: "blue", expired: "red" }[s] || "default";
}
function statusLabel(s) {
  return { available: "可用", inuse: "使用中", expired: "已过期" }[s] || s;
}
function isOverdue(item) {
  const last = item.borrowRecords?.[item.borrowRecords.length - 1];
  if (!last?.expectedReturn) return false;
  return new Date(last.expectedReturn) < new Date() && !last.returnedAt;
}

const matPage = ref({ total: 0 });
async function fetchMaterials(page = 1) {
  try {
    const res = await api.materials.list({ page, limit: 50 });
    materialsData.value = extractData(res);
    const pg = extractPagination(res);
    matPage.value = { total: pg.total || materialsData.value.length };
  } catch (e) {
    message.error("加载失败");
  }
}

function openDetail(item) {
  editingItem.value = { ...item };
  drawerVisible.value = true;
}

function openCreateModal() {
  Object.assign(form, {
    code: "",
    name: "",
    type: "",
    accountInfo: "",
    secretInfo: "",
    status: "available",
    description: "",
  });
  modalVisible.value = true;
}

async function deleteMaterial(id) {
  try {
    await api.materials.delete(id);
    message.success("已删除");
    drawerVisible.value = false;
    await fetchMaterials();
  } catch (e) {
    message.error("删除失败");
  }
}

async function fetchCustomers() {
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

function openBorrowModalFor(item) {
  editingItem.value = { ...item };
  borrowForm.customerName = "";
  borrowForm.contactName = "";
  borrowForm.reason = "";
  borrowForm.expectedReturn = undefined;
  borrowVisible.value = true;
}

async function handleCreate() {
  try {
    const r = await api.materials.create({ ...form });
    const result = r.data || r;
    if (form.file) {
      const fd = new FormData();
      fd.append("file", form.file);
      await api.materials.uploadAttachment(result._id, fd);
      form.file = null;
    }
    message.success("已创建");
    modalVisible.value = false;
    await fetchMaterials();
  } catch (e) {
    message.error("创建失败");
  }
}

async function saveDetail() {
  try {
    const item = editingItem.value;
    await api.materials.update(item._id, {
      code: item.code,
      name: item.name,
      type: item.type,
      accountInfo: item.accountInfo,
      secretInfo: item.secretInfo,
      status: item.status,
      description: item.description,
    });
    message.success("已保存");
    drawerVisible.value = false;
    await fetchMaterials();
  } catch (e) {
    message.error("保存失败");
  }
}

async function returnMaterialDirect(item) {
  try {
    await api.materials.returnMaterial(item._id);
    message.success("已归还");
    await fetchMaterials();
  } catch (e) {
    message.error("操作失败");
  }
}

async function handleBorrow() {
  if (!borrowForm.customerName || !borrowForm.reason) {
    message.warning("请填写客户和原因");
    return;
  }
  try {
    const payload = { ...borrowForm };
    if (payload.expectedReturn?.toISOString)
      payload.expectedReturn = payload.expectedReturn.toISOString();
    await api.materials.borrow(editingItem.value._id, payload);
    message.success("借出登记成功");
    borrowVisible.value = false;
    await fetchMaterials();
  } catch (e) {
    message.error("操作失败");
  }
}

async function handleDrawerUpload(file) {
  if (!editingItem.value._id) {
    message.warning("请先保存物料");
    return false;
  }
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await api.materials.uploadAttachment(editingItem.value._id, fd);
    editingItem.value.attachments =
      res.data?.attachments || editingItem.value.attachments;
    message.success("附件已上传");
  } catch (e) {
    message.error("上传失败");
  }
  return false;
}
async function removeAttachment(idx) {
  try {
    editingItem.value.attachments.splice(idx, 1);
    await api.materials.update(editingItem.value._id, {
      attachments: editingItem.value.attachments,
    });
    message.success("已删除");
  } catch (e) {
    message.error("删除失败");
  }
}
async function returnMaterial() {
  try {
    await api.materials.returnMaterial(editingItem.value._id);
    message.success("已归还");
    drawerVisible.value = false;
    await fetchMaterials();
  } catch (e) {
    message.error("操作失败");
  }
}

onMounted(async () => {
  fetchMaterials();
  fetchCustomers();
  try {
    const u = await api.users.list();
    personOptions.value = extractData(u).map((x) => ({
      value: x.name,
      label: x.name,
    }));
  } catch (e) {}
});
</script>

<style scoped>
.mat-page {
  max-width: 100%;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.mat-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
  cursor: pointer;
  transition: all var(--duration-fast);
}
.mat-card:hover {
  box-shadow: var(--shadow-md);
  border-color: var(--color-brand);
}
.mat-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-2);
}
.mat-code {
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  color: var(--color-brand);
  font-weight: var(--weight-semibold);
}
.mat-name {
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
  margin-bottom: var(--space-2);
}
.mat-info {
  display: flex;
  justify-content: space-between;
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  margin-bottom: var(--space-2);
}
.mat-footer {
  display: flex;
  justify-content: space-between;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border-light);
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
.info-view {
  padding: 8px 0;
}
.info-row {
  display: flex;
  padding: 7px 0;
  border-bottom: 1px solid #f3f4f6;
  font-size: 13px;
}
.info-lbl {
  width: 72px;
  color: #6b7280;
  flex-shrink: 0;
}
.info-val {
  color: #1a1a2e;
  flex: 1;
}
.info-sect {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 4px;
  padding-bottom: 4px;
  border-bottom: 1px solid #e5e7eb;
}
.attach-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
}
.attach-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  padding: 4px 0;
}
</style>
