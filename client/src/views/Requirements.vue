<template>
  <div class="req-page">
    <div class="action-bar">
      <a-button type="primary" @click="openCreateModal"
        ><plus-outlined /> 新建需求</a-button
      >
      <a-button @click="openImportModal">批量导入</a-button>
      <a-button
        @click="openAIModal"
        style="
          background: linear-gradient(135deg, #2563eb, #7c3aed);
          color: #fff;
          border: none;
        "
        >AI生成报告</a-button
      >
      <a-input-search
        v-model:value="searchText"
        placeholder="搜索需求..."
        style="width: 240px"
        allow-clear
        @search="onSearch"
      />
      <a-radio-group v-model:value="viewMode" button-style="solid" size="small">
        <a-radio-button value="kanban">看板</a-radio-button>
        <a-radio-button value="list">列表</a-radio-button>
      </a-radio-group>
      <a-button @click="openMonthlyReport">月报</a-button>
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
      ><a-button size="small" danger @click="batchDelete">批量删除</a-button
      ><a-select
        v-if="statusOptions.length"
        v-model:value="batchStatusValue"
        size="small"
        placeholder="批量改状态"
        style="width: 130px"
        :options="statusOptions"
        @change="batchChangeStatus"
        allowClear
      /><a @click="clearSelection" style="font-size: 12px">取消</a>
    </div>

    <!-- Kanban -->
    <KanbanBoard
      v-if="viewMode === 'kanban'"
      :columns="columns"
      @open-detail="openDetail"
    />

    <!-- List -->
    <a-card v-else>
      <a-table
        :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
        :columns="tableColumns"
        :data-source="allRequirements"
        :pagination="{
          current: reqPage.current,
          pageSize: reqPage.pageSize,
          total: reqPage.total,
          showSizeChanger: true,
          showTotal: (t) => '共 ' + t + ' 条',
        }"
        :loading="loading"
        row-key="_id"
        size="small"
        @change="
          (pg) => {
            reqPage.pageSize = pg.pageSize;
            fetchRequirements(pg.current);
          }
        "
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'priority'"
            ><a-tag
              :color="
                record.priority === 'P0'
                  ? 'red'
                  : record.priority === 'P1'
                    ? 'orange'
                    : 'default'
              "
              >{{ record.priority }}</a-tag
            ></template
          >
          <template v-if="column.key === 'status'"
            ><a-tag :color="statusColor(record.status)">{{
              statusLabel(record.status)
            }}</a-tag></template
          >
          <template v-if="column.key === 'action'"
            ><a @click="openDetail(record)">详情</a></template
          >
        </template>
      </a-table>
    </a-card>

    <!-- Create Modal -->
    <a-modal
      v-model:open="modalVisible"
      title="新建需求"
      @ok="handleSubmit"
      width="520px"
    >
      <a-form :model="form" layout="vertical">
        <a-form-item label="需求名称" required
          ><a-input v-model:value="form.title"
        /></a-form-item>
        <a-row :gutter="12"
          ><a-col :span="12">
            <a-form-item label="所属系统" required
              ><a-select
                v-model:value="form.system"
                mode="combobox"
                placeholder="选择或输入系统"
                :options="[
                  { value: 'InterAdmin', label: 'InterAdmin' },
                  { value: 'Payment System', label: 'Payment System' },
                  { value: 'ERM Platform', label: 'ERM Platform' },
                ]"
                show-search
            /></a-form-item> </a-col
          ><a-col :span="12">
            <a-form-item label="优先级" required
              ><a-select v-model:value="form.priority"
                ><a-select-option value="P0">P0 紧急</a-select-option
                ><a-select-option value="P1">P1 重要</a-select-option
                ><a-select-option value="P2">P2 普通</a-select-option></a-select
              ></a-form-item
            >
          </a-col></a-row
        >
        <a-form-item label="客户"
          ><a-auto-complete
            v-model:value="form.customer"
            placeholder="选择或输入客户名"
            :options="filteredCustomerOptions"
            allow-clear
            style="width: 100%"
            @search="onReqCustomerSearch"
        /></a-form-item>
        <a-row :gutter="12"
          ><a-col :span="12">
            <a-form-item label="提交人"
              ><a-auto-complete
                v-model:value="form.submitter"
                placeholder="选择或输入"
                :options="personOptions"
                style="width: 100%"
            /></a-form-item> </a-col
          ><a-col :span="12">
            <a-form-item label="跟进人"
              ><a-auto-complete
                v-model:value="form.follower"
                placeholder="选择或输入"
                :options="personOptions"
                style="width: 100%"
            /></a-form-item> </a-col
        ></a-row>
        <a-row :gutter="12"
          ><a-col :span="12">
            <a-form-item label="提交日期"
              ><a-date-picker
                v-model:value="form.submitDate"
                style="width: 100%"
                placeholder="选择日期"
            /></a-form-item> </a-col
          ><a-col :span="12">
            <a-form-item label="期望完成"
              ><a-date-picker
                v-model:value="form.dueDate"
                style="width: 100%"
                placeholder="选择日期"
            /></a-form-item> </a-col
        ></a-row>
        <a-form-item label="描述"
          ><a-textarea v-model:value="form.description" :rows="3"
        /></a-form-item>
      </a-form>
      <div
        style="
          margin-top: 8px;
          color: var(--color-text-muted);
          font-size: var(--text-xs);
        "
      >
        创建后可上传截图和附件
      </div>
    </a-modal>

    <!-- Detail/Edit Drawer -->
    <RequirementDetailDrawer
      :visible="drawerVisible"
      :item="editingItem"
      :customerOptions="filteredCustomerOptions"
      :customerOptionsAll="customerOptionsAll"
      :personOptions="personOptions"
      @close="drawerVisible = false"
      @saved="fetchRequirements"
      @deleted="fetchRequirements"
      @update:customerOptions="(v) => (filteredCustomerOptions = v)"
    />

    <!-- Monthly Report Modal -->
    <a-modal
      v-model:open="reportVisible"
      :title="reportTitle"
      width="700px"
      :footer="null"
    >
      <div
        style="
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        "
      >
        <span style="font-weight: 600; font-size: 15px"
          >{{ reportYear }}年{{ reportMonth }}月 需求台账月报</span
        >
        <a-space>
          <a-button size="small" @click="prevReportMonth">← 上月</a-button>
          <a-button size="small" @click="nextReportMonth">下月 →</a-button>
        </a-space>
      </div>
      <a-table
        :columns="reportCols"
        :data-source="reportRows"
        :pagination="{
          pageSize: 20,
          showTotal: function (t) {
            return t;
          },
        }"
        size="small"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'tags'">
            <a-tag
              v-for="t in record.tags"
              :key="t"
              size="small"
              style="margin-right: 4px"
              >{{ t }}</a-tag
            >
          </template>
          <template v-if="column.key === 'status'"
            ><a-tag :color="statusColor(record.status)">{{
              statusLabel(record.status)
            }}</a-tag></template
          >
        </template>
      </a-table>
    </a-modal>

    <!-- Export Modal -->
    <a-modal
      v-model:open="exportVisible"
      title="选择需求生成报送文档"
      @ok="handleExport"
      width="600px"
    >
      <a-input-search
        v-model:value="exportSearch"
        placeholder="搜索需求..."
        style="margin-bottom: 12px; width: 100%"
      />
      <div style="max-height: 400px; overflow-y: auto">
        <a-checkbox-group v-model:value="exportIds" style="width: 100%">
          <div
            v-for="item in filteredExportList"
            :key="item._id"
            style="
              display: flex;
              align-items: center;
              padding: 6px 0;
              border-bottom: 1px solid #f3f4f6;
            "
          >
            <a-checkbox :value="item._id" style="margin-right: 8px" />
            <div>
              <div style="font-size: 13px">{{ item.title }}</div>
              <div style="font-size: 11px; color: #64748b">
                {{ item.system }} · {{ item.customer }} · {{ item.priority }}
              </div>
            </div>
          </div>
        </a-checkbox-group>
      </div>
    </a-modal>

    <!-- Import Modal -->
    <a-modal
      v-model:open="importVisible"
      title="批量导入需求"
      @ok="handleImport"
      width="600px"
    >
      <a-upload-dragger
        :before-upload="handleFileUpload"
        :show-upload-list="false"
        accept=".csv"
        style="margin-bottom: 12px"
      >
        <p class="ant-upload-drag-icon">
          <inbox-outlined style="font-size: 36px; color: #1a3d7c" />
        </p>
        <p class="ant-upload-text">点击或拖拽 CSV 文件到此区域</p>
        <p class="ant-upload-hint">支持 .csv 文件，UTF-8 编码</p>
      </a-upload-dragger>
      <div
        v-if="importFileName"
        style="font-size: 12px; color: #16a34a; margin-bottom: 8px"
      >
        已选择：{{ importFileName }}
      </div>
      <a-divider>或手动粘贴</a-divider>
      <a-textarea
        v-model:value="importData"
        :rows="6"
        placeholder="Title, System, Customer, Priority, Description&#10;Optimize query performance, InterAdmin, Example Tech, P1, Add filter criteria"
      />
      <a-divider />
      <a-button size="small" @click="downloadTemplate">下载导入模板</a-button>
    </a-modal>

    <!-- AI Report Modal -->
    <a-modal
      v-model:open="aiVisible"
      title="AI 需求报告生成"
      width="800px"
      :footer="null"
    >
      <a-steps :current="aiStep" size="small" style="margin-bottom: 16px">
        <a-step title="选择需求" />
        <a-step title="AI生成" />
        <a-step title="预览下载" />
      </a-steps>

      <a-alert
        v-if="aiError"
        :message="aiError"
        type="error"
        show-icon
        closable
        style="margin-bottom: 12px"
        @close="aiError = ''"
      />

      <!-- Step 1: Select -->
      <div v-if="aiStep === 0">
        <a-input-search
          v-model:value="aiSearch"
          placeholder="搜索需求..."
          style="margin-bottom: 12px; width: 100%"
        />
        <div style="max-height: 300px; overflow-y: auto">
          <a-checkbox-group v-model:value="aiIds" style="width: 100%">
            <div
              v-for="item in aiFilteredList"
              :key="item._id"
              style="
                display: flex;
                align-items: center;
                padding: 6px 0;
                border-bottom: 1px solid var(--color-border-light);
              "
            >
              <a-checkbox :value="item._id" style="margin-right: 8px" />
              <div>
                <div style="font-size: 13px">{{ item.title }}</div>
                <div style="font-size: 11px; color: var(--color-text-muted)">
                  {{ item.system }} · {{ item.customer }} ·
                  {{ item.priority }}
                </div>
              </div>
            </div>
          </a-checkbox-group>
        </div>
        <div
          style="
            margin-top: 12px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          "
        >
          <span style="font-size: 12px; color: var(--color-text-muted)"
            >已选 {{ aiIds.length }} 条，今日剩余
            {{ 20 - aiUsedToday }} 次</span
          >
          <a-button
            type="primary"
            @click="startAIGenerate"
            :disabled="aiIds.length === 0"
            :loading="aiLoading"
            >开始生成</a-button
          >
        </div>
      </div>

      <!-- Step 2: Generating -->
      <div v-if="aiStep === 1" style="text-align: center; padding: 40px">
        <a-spin size="large" />
        <div style="margin-top: 16px; color: var(--color-text-secondary)">
          AI 正在分析需求并生成报告...
        </div>
        <div
          style="
            font-size: 12px;
            color: var(--color-text-muted);
            margin-top: 8px;
          "
        >
          预计需要 10-30 秒
        </div>
      </div>

      <!-- Step 3: Preview -->
      <div v-if="aiStep === 2">
        <div
          v-if="aiResults.length > 0"
          style="max-height: 500px; overflow-y: auto"
        >
          <div
            v-for="(r, i) in aiResults"
            :key="i"
            style="
              margin-bottom: 16px;
              padding: 16px;
              background: #fff;
              border: 1px solid #e5e7eb;
              border-radius: 8px;
            "
          >
            <div
              style="
                font-size: 15px;
                font-weight: 700;
                color: #1a3d7c;
                margin-bottom: 8px;
              "
            >
              需求{{ i + 1 }}：{{ r.title }}
            </div>
            <div style="font-size: 12px; color: #64748b; margin-bottom: 12px">
              编号：{{ r.number }} &nbsp;|&nbsp; 客户：{{
                r.customer
              }}
              &nbsp;|&nbsp; 类型：{{ r.type }} &nbsp;|&nbsp; 紧急程度：<a-tag
                :color="
                  r.urgency?.includes('P0')
                    ? 'red'
                    : r.urgency?.includes('P1')
                      ? 'orange'
                      : 'default'
                "
                size="small"
                >{{ r.urgency }}</a-tag
              >
            </div>
            <div v-if="r.background" style="margin-bottom: 8px">
              <b style="font-size: 12px; color: #475569">需求背景</b>
              <div
                style="
                  font-size: 13px;
                  color: #1a1a2e;
                  line-height: 1.8;
                  white-space: pre-wrap;
                "
              >
                {{ r.background }}
              </div>
            </div>
            <div v-if="r.content" style="margin-bottom: 8px">
              <b style="font-size: 12px; color: #475569">需求内容</b>
              <div
                style="
                  font-size: 13px;
                  color: #1a1a2e;
                  line-height: 1.8;
                  white-space: pre-wrap;
                "
              >
                {{ r.content }}
              </div>
            </div>
            <div v-if="r.flow" style="margin-bottom: 8px">
              <b style="font-size: 12px; color: #475569">业务说明</b>
              <div
                style="
                  font-size: 13px;
                  color: #1a1a2e;
                  line-height: 1.8;
                  white-space: pre-wrap;
                "
              >
                {{ r.flow }}
              </div>
            </div>
            <div v-if="r.impact" style="margin-bottom: 8px">
              <b style="font-size: 12px; color: #475569">影响范围</b>
              <div
                style="
                  font-size: 13px;
                  color: #1a1a2e;
                  line-height: 1.8;
                  white-space: pre-wrap;
                "
              >
                {{ r.impact }}
              </div>
            </div>
            <div v-if="r.acceptance">
              <b style="font-size: 12px; color: #475569">验收标准</b>
              <div
                style="
                  font-size: 13px;
                  color: #1a1a2e;
                  line-height: 1.8;
                  white-space: pre-wrap;
                "
              >
                {{ r.acceptance }}
              </div>
            </div>
          </div>
        </div>
        <a-empty v-else description="AI 未能生成有效内容" />
        <div
          style="
            margin-top: 16px;
            display: flex;
            gap: 8px;
            justify-content: flex-end;
          "
        >
          <a-button
            @click="
              aiStep = 0;
              aiError = '';
            "
            >返回重选</a-button
          >
          <a-button type="primary" @click="downloadAIWord"
            >下载 Word 报告</a-button
          >
        </div>
      </div>
    </a-modal>

    <!-- Lightbox -->
    <div v-if="lightboxUrl" class="lightbox" @click="lightboxUrl = null">
      <img :src="lightboxUrl" class="lightbox-img" @click.stop />
      <a-button
        class="lightbox-close"
        @click="lightboxUrl = null"
        shape="circle"
        size="large"
        >✕</a-button
      >
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from "vue";
import { message } from "ant-design-vue";
import {
  PlusOutlined,
  FileTextOutlined,
  InboxOutlined,
  SendOutlined,
  UserOutlined,
} from "@ant-design/icons-vue";
import dayjs from "dayjs";
import draggable from "vuedraggable";

var reportVisible = ref(false);
var reportYear = ref(new Date().getFullYear());
var reportMonth = ref(new Date().getMonth() + 1);
var reportRows = ref([]);
var reportTitle = computed(function () {
  return reportYear.value + "年" + reportMonth.value + "月 需求台账月报";
});
var reportCols = [
  { title: "日期", dataIndex: "createdAt", width: 100 },
  { title: "需求", dataIndex: "title", width: 200, ellipsis: true },
  { title: "客户", dataIndex: "customer", width: 120, ellipsis: true },
  { title: "状态", key: "status", width: 70 },
  { title: "内容", dataIndex: "content", ellipsis: true },
  { title: "登记人", dataIndex: "createdByName", width: 80 },
];
async function openMonthlyReport() {
  reportVisible.value = true;
  await fetchMonthlyReport();
}
async function fetchMonthlyReport() {
  try {
    var r = await api.requirements.monthlyReport({
      year: reportYear.value,
      month: reportMonth.value,
    });
    reportRows.value = (r.data && r.data.rows) || [];
  } catch (_) {}
}
function prevReportMonth() {
  if (reportMonth.value === 1) {
    reportMonth.value = 12;
    reportYear.value--;
  } else {
    reportMonth.value--;
  }
  fetchMonthlyReport();
}
function nextReportMonth() {
  if (reportMonth.value === 12) {
    reportMonth.value = 1;
    reportYear.value++;
  } else {
    reportMonth.value++;
  }
  fetchMonthlyReport();
}
import api from "../api";

const selectedRowKeys = ref([]);
const selectedRows = ref([]);
const batchStatusValue = ref(undefined);
const statusOptions = [
  { value: "draft", label: "撰写" },
  { value: "submitted", label: "已提交" },
  { value: "following", label: "跟进中" },
  { value: "testing", label: "测试中" },
  { value: "released", label: "已发布" },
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
    await api.requirements.batch({
      ids: selectedRowKeys.value,
      action: "delete",
    });
    message.success("已删除");
    clearSelection();
    fetchRequirements();
  } catch (_) {
    message.error("批量删除失败");
  }
}
async function batchChangeStatus(val) {
  if (!val) return;
  try {
    await api.requirements.batch({
      ids: selectedRowKeys.value,
      action: "status",
      value: val,
    });
    message.success("已更新");
    clearSelection();
    fetchRequirements();
  } catch (_) {
    message.error("批量更新失败");
  }
}
import client from "../api/client";
import { extractData, extractPagination } from "../api/helpers";
import KanbanBoard from "../components/requirements/KanbanBoard.vue";
import RequirementDetailDrawer from "../components/requirements/RequirementDetailDrawer.vue";

const viewMode = ref("kanban");
const activeCol = ref(null);
const searchText = ref("");
const loading = ref(false);
const exporting = ref(false);
const exportVisible = ref(false);
const exportIds = ref([]);
const exportSearch = ref("");
const modalVisible = ref(false);
const drawerVisible = ref(false);
const allRequirements = ref([]);
const checkedIds = ref([]);
const personOptions = ref([]);
const customerOptions = ref([]);
const customerOptionsAll = ref([]);
const filteredCustomerOptions = ref([]);
function onReqCustomerSearch(val) {
  if (!val || !val.trim()) {
    filteredCustomerOptions.value = customerOptionsAll.value.slice(0, 50);
    return;
  }
  const lower = val.toLowerCase();
  filteredCustomerOptions.value = customerOptionsAll.value
    .filter((o) => o.value.toLowerCase().includes(lower))
    .slice(0, 20);
}

const filteredExportList = computed(() => {
  const drafts = allRequirements.value.filter((r) => r.status === "draft");
  if (!exportSearch.value) return drafts;
  const kw = exportSearch.value.toLowerCase();
  return drafts.filter((r) => (r.title || "").toLowerCase().includes(kw));
});

const form = reactive({
  title: "",
  system: undefined,
  priority: undefined,
  customer: "",
  submitter: "",
  follower: "",
  description: "",
  dueDate: undefined,
  submitDate: undefined,
});
const editingItem = ref({});
const ledgerLimit = ref(3);
const newLedger = reactive({ content: "", tags: [] });

const blockedFlag = computed({
  get: () => editingItem.value.flags?.includes("blocked"),
  set: () => {},
});
const laggingFlag = computed({
  get: () => editingItem.value.flags?.includes("lagging"),
  set: () => {},
});

const columns = reactive([
  { key: "draft", label: "撰写", color: "#fa8c16", items: [] },
  { key: "submitted", label: "已提交", color: "#2563eb", items: [] },
  { key: "following", label: "跟进中", color: "#7c3aed", items: [] },
  { key: "testing", label: "测试中", color: "#16a34a", items: [] },
  { key: "released", label: "已发布", color: "#6b7280", items: [] },
]);

const tableColumns = [
  { title: "需求名称", dataIndex: "title", ellipsis: true },
  { title: "系统", dataIndex: "system", width: 110 },
  { title: "客户", dataIndex: "customer", width: 130 },
  { title: "提交人", dataIndex: "submitter", width: 80 },
  { title: "跟进人", dataIndex: "follower", width: 80 },
  { title: "优先级", key: "priority", width: 70 },
  { title: "状态", key: "status", width: 70 },
  { title: "提交日期", dataIndex: "submitDate", width: 100 },
  { title: "期望完成", dataIndex: "dueDate", width: 100 },
  { title: "操作", key: "action", width: 60 },
];

function statusColor(s) {
  return (
    {
      draft: "orange",
      submitted: "blue",
      following: "purple",
      testing: "green",
      released: "default",
    }[s] || "default"
  );
}
function statusLabel(s) {
  return (
    {
      draft: "撰写",
      submitted: "已提交",
      following: "跟进中",
      testing: "测试中",
      released: "已发布",
    }[s] || s
  );
}

function groupByStatus(list) {
  columns.forEach((c) => (c.items = []));
  list.forEach((item) => {
    const col = columns.find((c) => c.key === item.status);
    if (col) col.items.push(item);
    else columns[0].items.push(item);
  });
}

const reqPage = ref({ current: 1, pageSize: 20, total: 0 });
async function fetchRequirements(page = 1) {
  loading.value = true;
  try {
    const limit = viewMode.value === "kanban" ? 500 : reqPage.value.pageSize;
    const res = await api.requirements.list({
      page: viewMode.value === "kanban" ? 1 : page,
      limit,
    });
    const data = extractData(res);
    allRequirements.value = data;
    const pg = extractPagination(res);
    reqPage.value = {
      current: pg.page || page,
      pageSize: pg.limit || 20,
      total: pg.total || 0,
    };
    groupByStatus(data);
  } catch (e) {
    message.error("加载失败");
  } finally {
    loading.value = false;
  }
}

// === AI Report ===
const aiVisible = ref(false);
const aiStep = ref(0);
const aiIds = ref([]);
const aiSearch = ref("");
const aiLoading = ref(false);
const aiResults = ref([]);
const aiError = ref("");
const aiUsedToday = ref(0);

const aiFilteredList = computed(() => {
  const list = allRequirements.value.filter((r) => r.status === "draft");
  if (!aiSearch.value) return list;
  return list.filter((r) => r.title.includes(aiSearch.value));
});

const aiColumns = [
  { title: "序号", key: "index", width: 50 },
  { title: "编号", dataIndex: "number", width: 110 },
  { title: "需求标题", dataIndex: "title", width: 180, ellipsis: true },
  { title: "客户", dataIndex: "customer", width: 120, ellipsis: true },
  { title: "类型", dataIndex: "type", width: 90 },
  { title: "紧急程度", dataIndex: "urgency", width: 80 },
  { title: "背景/现状", dataIndex: "background", width: 200, ellipsis: true },
  { title: "需求内容", dataIndex: "content", width: 200, ellipsis: true },
  { title: "业务流程", dataIndex: "flow", width: 180, ellipsis: true },
  { title: "验收标准", dataIndex: "acceptance", width: 180, ellipsis: true },
];

function openAIModal() {
  aiVisible.value = true;
  aiStep.value = 0;
  aiIds.value = [];
  aiSearch.value = "";
  aiError.value = "";
  aiResults.value = [];
  aiUsedToday.value = parseInt(localStorage.getItem("ai_used_today") || "0");
}

async function startAIGenerate() {
  if (aiIds.value.length === 0) return;
  aiLoading.value = true;
  aiStep.value = 1;
  aiError.value = "";
  try {
    const res = await client.post(
      "/report/generate",
      { ids: aiIds.value },
      { timeout: 300000 },
    );
    aiResults.value = res.data.requirements || [];
    const used =
      (parseInt(localStorage.getItem("ai_used_today") || "0") || 0) + 1;
    localStorage.setItem("ai_used_today", used);
    aiUsedToday.value = used;
    aiStep.value = 2;
  } catch (e) {
    aiError.value = e.response?.data?.message || "生成失败，请重试";
    aiStep.value = 0;
  } finally {
    aiLoading.value = false;
  }
}

async function downloadAIWord() {
  if (aiResults.value.length === 0) return;
  try {
    const res = await fetch("/api/report/download", {
      credentials: "same-origin",
    });
    if (!res.ok) {
      message.error("下载失败");
      return;
    }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download =
      "AI需求报告_" + new Date().toISOString().slice(0, 10) + ".docx";
    a.click();
    message.success("报告已下载");
  } catch (e) {
    message.error("下载失败");
  }
}

// Image upload & lightbox
const lightboxUrl = ref(null);
function isImage(url) {
  return /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?|$)/i.test(url);
}
function openLightbox(url) {
  lightboxUrl.value = url;
}

async function handlePaste(e) {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        message.loading("正在上传截图...", 0);
        await handleUpload(file);
        message.destroy();
        message.success("截图已粘贴");
      }
    }
  }
}

async function handleUpload(file) {
  if (!editingItem.value._id) {
    message.warning("请先保存需求");
    return false;
  }
  const fd = new FormData();
  fd.append("files", file);
  try {
    const res = await fetch(
      `/api/requirements/${editingItem.value._id}/upload`,
      {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      },
    );
    if (res.ok) {
      const data = await res.json();
      editingItem.value.screenshots = data.screenshots || [];
      message.success("上传成功");
    } else {
      const errData = await res.json().catch(() => ({}));
      message.error(errData.message || "上传失败");
    }
  } catch (e) {
    message.error("上传失败: " + (e.message || "网络错误"));
  }
  return false;
}

function downloadFile(url) {
  const a = document.createElement("a");
  a.href = url;
  a.download = url.split("/").pop();
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function downloadAll() {
  const urls = editingItem.value.screenshots || [];
  urls.forEach((url, i) => {
    setTimeout(() => downloadFile(url), i * 300);
  });
  message.success(`开始下载 ${urls.length} 个文件`);
}

async function onDragStatus(evt, newStatus) {
  if (evt.added) {
    const item = evt.added.element;
    item.status = newStatus;
    try {
      await api.requirements.update(item._id, { status: newStatus });
    } catch (e) {}
  }
}

async function removeScreenshot(idx) {
  try {
    const res = await fetch(
      `/api/requirements/${editingItem.value._id}/screenshot/${idx}`,
      {
        method: "DELETE",
        credentials: "same-origin",
      },
    );
    if (res.ok) {
      const data = await res.json();
      editingItem.value.screenshots = data.screenshots || [];
    }
  } catch (e) {
    message.error("删除失败");
  }
}

function reqTagLabel(t) {
  return (
    {
      analysis: "需求分析",
      dev: "开发",
      test: "测试",
      communication: "沟通",
      other: "其他",
    }[t] || t
  );
}

async function addLedger() {
  if (!newLedger.content) {
    message.warning("请输入台账内容");
    return;
  }
  try {
    const res = await api.requirements.addLedger(editingItem.value._id, {
      ...newLedger,
    });
    const updated = res.data || res;
    editingItem.value.ledgers = updated.ledgers || editingItem.value.ledgers;
    message.success("台账已添加");
    newLedger.content = "";
    newLedger.tags = [];
  } catch (e) {
    message.error("添加失败");
  }
}

function deleteLedger(index) {
  editingItem.value.ledgers.splice(index, 1);
  try {
    api.requirements.update(editingItem.value._id, {
      ledgers: editingItem.value.ledgers,
    });
  } catch (e) {
    message.error("删除失败");
  }
}

function editLedger(index, field, value) {
  editingItem.value.ledgers[index][field] = value;
  try {
    api.requirements.update(editingItem.value._id, {
      ledgers: editingItem.value.ledgers,
    });
  } catch (e) {}
}

function onSearch(v) {
  if (!v) {
    groupByStatus(allRequirements.value);
    return;
  }
  const kw = v.toLowerCase();
  groupByStatus(
    allRequirements.value.filter(
      (r) =>
        (r.title || "").toLowerCase().includes(kw) ||
        (r.customer || "").toLowerCase().includes(kw),
    ),
  );
}

// Open detail drawer
function openDetail(item) {
  editingItem.value = { ...item };
  if (editingItem.value.submitDate)
    editingItem.value.submitDate = dayjs(editingItem.value.submitDate);
  if (editingItem.value.dueDate)
    editingItem.value.dueDate = dayjs(editingItem.value.dueDate);
  ledgerLimit.value = 3;
  newLedger.content = "";
  newLedger.tags = [];
  drawerVisible.value = true;
}

// Save detail fields
async function saveDetail() {
  const item = editingItem.value;
  try {
    const toISO = (v) => (v?.toISOString ? v.toISOString() : v || undefined);
    await api.requirements.update(item._id, {
      title: item.title,
      system: item.system,
      customer: item.customer,
      submitter: item.submitter,
      follower: item.follower,
      priority: item.priority,
      status: item.status,
      description: item.description,
      submitDate: toISO(item.submitDate),
      dueDate: toISO(item.dueDate),
    });
    message.success("已保存");
    drawerVisible.value = false;
    await fetchRequirements();
  } catch (e) {
    message.error("保存失败");
  }
}

async function saveField(field, value) {
  try {
    const v =
      field === "submitDate" || field === "dueDate"
        ? value?.toISOString
          ? value.toISOString()
          : value
        : value;
    await api.requirements.update(editingItem.value._id, { [field]: v });
  } catch (e) {}
}

async function toggleFlag(flag) {
  let flags = editingItem.value.flags || [];
  if (flags.includes(flag)) flags = flags.filter((f) => f !== flag);
  else flags.push(flag);
  editingItem.value.flags = flags;
  try {
    await api.requirements.update(editingItem.value._id, { flags });
    message.success(
      flag === "blocked"
        ? flags.includes("blocked")
          ? "已标记受阻"
          : "已取消受阻"
        : flags.includes("lagging")
          ? "已标记滞后"
          : "已取消滞后",
    );
    await fetchRequirements();
  } catch (e) {
    message.error("操作失败");
  }
}

async function deleteItem() {
  try {
    await api.requirements.delete(editingItem.value._id);
    message.success("已删除");
    drawerVisible.value = false;
    await fetchRequirements();
  } catch (e) {
    message.error("删除失败");
  }
}

// Create
function openCreateModal() {
  modalVisible.value = true;
}
async function handleSubmit() {
  if (!form.title || !form.system || !form.priority) {
    message.warning("请填写必填项");
    return;
  }
  try {
    await api.requirements.create({
      ...form,
      customer: form.customer || "--",
      submitter: form.submitter || "",
      follower: form.follower || "",
      dueDate: form.dueDate?.format?.("YYYY-MM-DD") || form.dueDate,
      submitDate: form.submitDate?.format?.("YYYY-MM-DD") || form.submitDate,
    });
    message.success("创建成功");
    modalVisible.value = false;
    Object.assign(form, {
      title: "",
      system: undefined,
      priority: undefined,
      customer: "",
      submitter: "",
      follower: "",
      description: "",
      dueDate: undefined,
      submitDate: undefined,
    });
    await fetchRequirements();
  } catch (e) {
    message.error("创建失败");
  }
}

// Export
const importVisible = ref(false);
const importData = ref("");
const importFileName = ref("");
function openImportModal() {
  importData.value = "";
  importFileName.value = "";
  importVisible.value = true;
}
function handleFileUpload(file) {
  const r = new FileReader();
  r.onload = (e) => {
    importData.value = e.target.result;
    importFileName.value = file.name;
  };
  r.readAsText(file, "UTF-8");
  return false;
}
async function handleImport() {
  if (!importData.value) {
    message.warning("请粘贴CSV数据");
    return;
  }
  const lines = importData.value.split("\n").filter((l) => l.trim());
  if (lines.length < 2) {
    message.warning("至少需要标题行+1条数据");
    return;
  }
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^﻿/, ""));
  const reqs = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(",");
    const row = {};
    headers.forEach((h, j) => {
      row[h] = vals[j]?.trim();
    });
    if (!row["需求标题"]) continue;
    reqs.push({
      title: row["需求标题"],
      system: row["所属系统"],
      customer: row["客户"],
      priority: row["优先级"] || "P2",
      description: row["描述"] || "",
    });
  }
  try {
    await client.post("/requirements/import", { requirements: reqs });
    message.success(`导入${reqs.length}条需求`);
    importVisible.value = false;
    fetchRequirements();
  } catch (e) {
    message.error("导入失败");
  }
}
function downloadTemplate() {
  const csv =
    "需求标题,所属系统,客户,优先级,描述\n优化查询性能,InterAdmin,Example Tech,P1,增加筛选条件";
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "需求导入模板.csv";
  a.click();
}

function openExportModal() {
  exportSearch.value = "";
  exportIds.value = allRequirements.value
    .filter((r) => r.status === "draft")
    .map((r) => r._id);
  exportVisible.value = true;
}

async function handleExport() {
  const ids = exportIds.value;
  if (ids.length === 0) {
    message.warning("请至少勾选一条需求");
    return;
  }
  exporting.value = true;
  try {
    const res = await api.requirements.exportWord(ids);
    const blob = new Blob(
      [
        "﻿" +
          (typeof res.data === "string" ? res.data : JSON.stringify(res.data)),
      ],
      { type: "text/csv;charset=utf-8" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `需求报送_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    message.success("导出成功");
    exportVisible.value = false;
  } catch (e) {
    message.error("导出失败");
  } finally {
    exporting.value = false;
  }
}

onMounted(async () => {
  fetchRequirements();
  // Load person options from users
  try {
    const u = await api.users.list();
    personOptions.value = extractData(u).map((x) => ({
      value: x.name,
      label: x.name,
    }));
  } catch (e) {
    personOptions.value = [];
  }
  // Load customer names from all sources
  try {
    const [c1, c2, c3] = await Promise.allSettled([
      api.customers.list({ limit: 1000 }),
      api.ops.list({ limit: 1000 }),
      api.deployments.list({ limit: 1000 }),
    ]);
    const names = new Set();
    [c1, c2, c3].forEach((r) => {
      if (r.status === "fulfilled") {
        const d = extractData(r.value);
        d.forEach((x) => {
          if (x.name) names.add(x.name);
          if (x.customerName) names.add(x.customerName);
        });
      }
    });
    customerOptions.value = [...names].map((n) => ({ value: n, label: n }));
    customerOptionsAll.value = customerOptions.value;
    filteredCustomerOptions.value = customerOptionsAll.value.slice(0, 50);
  } catch (e) {
    customerOptions.value = [];
  }
});
</script>

<style scoped>
.req-page {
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

/* Kanban */
.kanban-wrap {
  display: flex;
  gap: 12px;
  height: calc(100vh - 150px);
}
.kanban-col {
  flex: 1;
  min-width: 220px;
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
  color: #64748b;
  font-size: 12px;
  padding: 40px 0;
}

/* Cards */
.req-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.req-card:hover {
  border-color: #1a3d7c;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.req-card.blocked {
  border-color: #fecaca;
  background: #fffbfb;
}
.req-card.lagging {
  border-color: #fed7aa;
}
.card-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.tag-p {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 3px;
}
.p-P0 {
  background: #fef2f2;
  color: #dc2626;
}
.p-P1 {
  background: #fff7ed;
  color: #ea580c;
}
.p-P2 {
  background: #f5f5f5;
  color: #6b7280;
}
.tag-sys {
  font-size: 10px;
  color: #6b7280;
  background: #f3f4f6;
  padding: 2px 6px;
  border-radius: 3px;
}
.tag-b {
  font-size: 10px;
  color: #dc2626;
  background: #fef2f2;
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 600;
}
.tag-l {
  font-size: 10px;
  color: #d97706;
  background: #fffbeb;
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 600;
}
.card-title {
  font-size: 13px;
  font-weight: 550;
  line-height: 1.4;
  margin-bottom: 6px;
}
.card-info {
  font-size: 11px;
  color: #6b7280;
}

/* Thumbnails */
.thumb-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.thumb-wrap {
  position: relative;
  aspect-ratio: 1;
  border-radius: 6px;
  overflow: hidden;
  background: #e5e7eb;
}
.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  cursor: pointer;
}
.thumb-img:hover {
  opacity: 0.8;
}
.thumb-file {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 10px;
  color: #6b7280;
  text-align: center;
  cursor: pointer;
}
.thumb-del {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 20px;
  height: 20px;
  min-width: 20px;
  padding: 0;
  font-size: 12px;
  line-height: 1;
  border-radius: 50%;
}
.thumb-dl {
  position: absolute;
  top: 2px;
  right: 26px;
  width: 20px;
  height: 20px;
  min-width: 20px;
  padding: 0;
  font-size: 11px;
  line-height: 1;
  border-radius: 50%;
}

.ledger-section {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
}

/* Lightbox */
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
}
.lightbox-img {
  max-width: 90vw;
  max-height: 90vh;
  border-radius: 8px;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.5);
}
.lightbox-close {
  position: fixed;
  top: 20px;
  right: 20px;
}
</style>
