<template>
  <div class="cust-page">
    <div class="action-bar">
      <a-button type="primary" @click="openCreateModal"
        ><plus-outlined /> 新建客户</a-button
      >
      <a-button @click="openImportModal">批量导入</a-button>
      <a-input-search
        v-model:value="searchText"
        placeholder="搜索客户..."
        style="width: 240px"
        allow-clear
        @search="onSearch"
      />
      <a-radio-group
        v-model:value="custViewMode"
        button-style="solid"
        size="small"
      >
        <a-radio-button value="kanban">看板</a-radio-button>
        <a-radio-button value="table">列表</a-radio-button>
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

    <div v-if="custViewMode === 'kanban'" class="pipeline">
      <div class="pipe-col" v-for="stage in stages" :key="stage.key">
        <div
          class="col-hdr"
          @click="activeStage = activeStage === stage.key ? null : stage.key"
        >
          <span>{{ stage.label }}</span
          ><span class="col-cnt">{{ stage.items.length }}</span>
        </div>
        <draggable
          v-model="stage.items"
          group="customers"
          :item-key="'_id'"
          :class="['col-body', { 'show-col': activeStage === stage.key }]"
          ghost-class="ghost"
          @change="(evt) => onDragStage(evt, stage.key)"
        >
          <template #item="{ element: item }">
            <div
              class="cust-card"
              @click="openDetail(item)"
              :class="{
                transferred: item.transferredToDeploy,
                failed: item.stage === 'failed',
              }"
            >
              <div class="card-name">{{ item.name }}</div>
              <div class="card-info">
                <span>{{ item.manager || "--" }}</span
                ><span>{{ item.salesPerson || "--" }}</span>
              </div>
              <div class="card-info">
                <span>{{ item.branch || "--" }}</span
                ><a-tag :color="stageColor(item.stage)">{{
                  stageLabel(item.stage)
                }}</a-tag>
              </div>
              <div v-if="item.transferredToDeploy" class="card-tag">
                已转部署
              </div>
              <div v-if="item.stage === 'failed'" class="card-tag fail-tag">
                {{ item.failReason }}
              </div>
            </div>
          </template>
        </draggable>
      </div>
    </div>

    <!-- Table View -->
    <a-table
      :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
      v-if="custViewMode === 'table'"
      :columns="custTableCols"
      :data-source="savedCustomers"
      :pagination="{ pageSize: 20, showTotal: (t) => '共 ' + t + ' 条' }"
      row-key="_id"
      size="small"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'stage'"
          ><a-tag :color="stageColor(record.stage)">{{
            stageLabel(record.stage)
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
      title="新建客户"
      @ok="handleCreate"
      width="520px"
    >
      <a-form :model="form" layout="vertical">
        <a-form-item label="客户名称" required
          ><a-input v-model:value="form.name"
        /></a-form-item>
        <a-row :gutter="12">
          <a-col :span="12"
            ><a-form-item label="客户经理"
              ><a-input v-model:value="form.manager" /></a-form-item
          ></a-col>
          <a-col :span="12"
            ><a-form-item label="联系方式"
              ><a-input v-model:value="form.managerPhone" /></a-form-item
          ></a-col>
        </a-row>
        <a-row :gutter="12">
          <a-col :span="12"
            ><a-form-item label="所属支行" required
              ><a-select
                v-model:value="form.branch"
                mode="combobox"
                placeholder="选择或输入支行"
                :options="
                  dictStore.branches.map((b) => ({ value: b, label: b }))
                "
                show-search /></a-form-item
          ></a-col>
          <a-col :span="12"
            ><a-form-item label="是否收费"
              ><a-select v-model:value="form.isPaid"
                ><a-select-option value="1">收费</a-select-option
                ><a-select-option value="0">免费</a-select-option></a-select
              ></a-form-item
            ></a-col
          >
        </a-row>
        <a-row :gutter="12"
          ><a-col :span="12"
            ><a-form-item label="营销阶段"
              ><a-select v-model:value="form.stage"
                ><a-select-option value="contact">接触中</a-select-option
                ><a-select-option value="negotiation">洽谈中</a-select-option
                ><a-select-option value="deployed"
                  >已上线</a-select-option
                ></a-select
              ></a-form-item
            ></a-col
          ><a-col :span="12"
            ><a-form-item label="预计签单日"
              ><a-date-picker
                v-model:value="form.estimatedDate"
                style="width: 100%"
                placeholder="选择日期" /></a-form-item></a-col
        ></a-row>
        <a-form-item label="营销人员"
          ><a-auto-complete
            v-model:value="form.salesPerson"
            placeholder="选择或输入营销人员"
            :options="salesOptions"
            style="width: 100%"
        /></a-form-item>
        <a-row :gutter="12"
          ><a-col :span="12"
            ><a-form-item label="客户系统"
              ><a-auto-complete
                v-model:value="form.systemInfo"
                placeholder="选择或输入ERP系统"
                :options="
                  dictStore.erpVendors.map((v) => ({ value: v, label: v }))
                " /></a-form-item></a-col
          ><a-col :span="12"
            ><a-form-item label="开户行情况"
              ><a-select
                v-model:value="form.otherPartners"
                mode="tags"
                placeholder="客户的开户行"
                :options="
                  dictStore.banks.map((b) => ({ value: b, label: b }))
                " /></a-form-item></a-col
        ></a-row>
        <a-form-item label="备注"
          ><a-textarea v-model:value="form.notes" :rows="2"
        /></a-form-item>
      </a-form>
    </a-modal>

    <!-- Detail Drawer -->
    <a-drawer
      v-model:open="drawerVisible"
      :title="editingItem.name || '客户详情'"
      width="800px"
    >
      <div v-if="editingItem._id" class="drawer-scroll">
        <div class="drawer-cols">
          <!-- 左：基本信息 直接编辑 -->
          <div class="drawer-left">
            <div class="info-sect">基本信息</div>
            <a-form layout="vertical">
              <a-form-item label="客户名称"
                ><a-input v-model:value="editingItem.name"
              /></a-form-item>
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="客户经理"
                    ><a-input
                      v-model:value="
                        editingItem.manager
                      " /></a-form-item></a-col
                ><a-col :span="12"
                  ><a-form-item label="联系方式"
                    ><a-input
                      v-model:value="
                        editingItem.managerPhone
                      " /></a-form-item></a-col
              ></a-row>
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="所属支行"
                    ><a-select
                      v-model:value="editingItem.branch"
                      mode="combobox"
                      placeholder="选择或输入支行"
                      :options="
                        dictStore.branches.map((b) => ({
                          value: b,
                          label: b,
                        }))
                      "
                      show-search /></a-form-item></a-col
                ><a-col :span="12"
                  ><a-form-item label="营销阶段"
                    ><a-select v-model:value="editingItem.stage"
                      ><a-select-option value="contact">接触中</a-select-option
                      ><a-select-option value="negotiation"
                        >洽谈中</a-select-option
                      ><a-select-option value="deployed">已上线</a-select-option
                      ><a-select-option value="failed"
                        >转化失败</a-select-option
                      ></a-select
                    ></a-form-item
                  ></a-col
                ></a-row
              >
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
                  ><a-form-item label="营销人员"
                    ><a-auto-complete
                      v-model:value="editingItem.salesPerson"
                      placeholder="选择或输入营销人员"
                      :options="salesOptions"
                      style="width: 100%" /></a-form-item></a-col
              ></a-row>
              <a-form-item label="客户系统"
                ><a-auto-complete
                  v-model:value="editingItem.systemInfo"
                  placeholder="选择或输入ERP系统"
                  :options="
                    dictStore.erpVendors.map((v) => ({ value: v, label: v }))
                  "
              /></a-form-item>
              <a-form-item label="开户行情况"
                ><a-select
                  v-model:value="editingItem.otherPartners"
                  mode="tags"
                  placeholder="选择或输入银行"
                  :options="
                    dictStore.banks.map((b) => ({ value: b, label: b }))
                  "
              /></a-form-item>
              <a-form-item label="备注"
                ><a-textarea v-model:value="editingItem.notes" :rows="2"
              /></a-form-item>
              <div
                v-if="editingItem.transferredToDeploy"
                style="
                  color: #16a34a;
                  font-size: var(--text-sm);
                  margin-bottom: 8px;
                "
              >
                已转为部署
              </div>
              <div v-if="editingItem.stage === 'failed'">
                <a-form-item label="失败原因"
                  ><a-input v-model:value="editingItem.failReason"
                /></a-form-item>
              </div>
            </a-form>
          </div>
          <!-- 右：跟进记录 -->
          <div class="drawer-right">
            <div class="info-sect">
              跟进记录 ({{ (editingItem.followUps || []).length }})
            </div>
            <a-timeline style="margin-top: 12px">
              <a-timeline-item
                v-for="(fu, i) in editingItem.followUps || []"
                :key="i"
                :color="
                  fu.method === '电话'
                    ? 'blue'
                    : fu.method === '上门'
                      ? 'green'
                      : 'orange'
                "
              >
                <div style="display: flex; align-items: center; gap: 8px">
                  <span style="font-size: 12px; color: #6b7280"
                    >{{ fu.date }} · {{ fu.method }}</span
                  >
                  <span
                    v-if="fu.createdByName"
                    style="font-size: 11px; color: #2563eb; font-weight: 500"
                    >{{ fu.createdByName }}</span
                  >
                  <span
                    style="cursor: pointer; color: #94a3b8"
                    @click="fu._editing = !fu._editing"
                    :title="fu._editing ? '保存' : '编辑'"
                    >{{ fu._editing ? "保存" : "编辑" }}</span
                  >
                  <a-popconfirm title="确认删除？" @confirm="deleteFollowup(i)"
                    ><span style="cursor: pointer; color: #94a3b8"
                      >✕</span
                    ></a-popconfirm
                  >
                </div>
                <div style="font-size: 13px; margin: 4px 0" v-if="!fu._editing">
                  {{ fu.summary }}
                </div>
                <a-input
                  v-else
                  v-model:value="fu.summary"
                  size="small"
                  style="margin: 4px 0"
                  @blur="
                    fu._editing = false;
                    editFollowup(i);
                  "
                />
                <div v-if="fu.nextStep" style="font-size: 12px; color: #64748b">
                  {{ fu.nextStep }}
                  {{ fu.nextStepDate ? "(" + fu.nextStepDate + ")" : "" }}
                </div>
              </a-timeline-item>
            </a-timeline>
            <a-divider>添加记录</a-divider>
            <a-form layout="vertical">
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="日期"
                    ><a-date-picker
                      v-model:value="newFollowup.date"
                      style="width: 100%"
                      placeholder="选择日期" /></a-form-item></a-col
                ><a-col :span="12"
                  ><a-form-item label="方式"
                    ><a-select
                      v-model:value="newFollowup.method"
                      mode="combobox"
                      :options="[
                        { value: '电话', label: '电话' },
                        { value: '上门', label: '上门' },
                        { value: '微信', label: '微信' },
                      ]" /></a-form-item></a-col
              ></a-row>
              <a-form-item label="沟通摘要"
                ><a-textarea v-model:value="newFollowup.summary" :rows="2"
              /></a-form-item>
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="下一步"
                    ><a-input
                      v-model:value="
                        newFollowup.nextStep
                      " /></a-form-item></a-col
                ><a-col :span="12"
                  ><a-form-item label="提醒日期"
                    ><a-date-picker
                      v-model:value="newFollowup.nextStepDate"
                      style="width: 100%"
                      placeholder="选择日期" /></a-form-item></a-col
              ></a-row>
              <a-button type="primary" block @click="addFollowup"
                >添加跟进记录</a-button
              >
            </a-form>
          </div>
        </div>
      </div>
      <div
        v-if="editingItem._id"
        style="display: flex; gap: 8px; justify-content: space-between"
      >
        <div>
          <a-button
            v-if="!editingItem.transferredToDeploy"
            @click="transferToDeploy"
            style="background: #f0fdf4; color: #16a34a; border-color: #bbf7d0"
            >转为部署</a-button
          >
          <a-button
            v-if="editingItem.stage !== 'failed'"
            @click="markFailed"
            style="
              background: #fef2f2;
              color: #dc2626;
              border-color: #fecaca;
              margin-left: 6px;
            "
            >标记失败</a-button
          >
        </div>
        <div style="display: flex; gap: 8px">
          <a-popconfirm title="确认删除？" @confirm="deleteCurrent">
            <a-button danger>删除</a-button>
          </a-popconfirm>
          <a-button type="primary" @click="saveDetail">保存</a-button>
        </div>
      </div>
    </a-drawer>

    <!-- Import Modal -->
    <a-modal
      v-model:open="importVisible"
      title="批量导入客户"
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
        placeholder="客户名称,客户经理,所属部门,营销阶段,是否收费,营销人员,备注
示例客户,张三,总部,接触中,是,张三,测试"
      />
      <a-divider />
      <a-button size="small" @click="downloadTemplate">下载导入模板</a-button>
    </a-modal>
  </div>
  <!-- 月报 Modal -->
  <a-modal
    v-model:open="reportVisible"
    :title="reportTitle"
    width="860px"
    :footer="null"
  >
    <div
      style="
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 16px;
        margin-bottom: 16px;
      "
    >
      <a-button size="small" @click="prevMonth">← 上月</a-button>
      <span style="font-weight: 600; font-size: 15px"
        >{{ reportYear }}年{{ reportMonth }}月</span
      >
      <a-button size="small" @click="nextMonth">下月 →</a-button>
    </div>
    <a-table
      :columns="reportColumns"
      :data-source="reportRows"
      :pagination="{ pageSize: 20, showTotal: (t) => '共 ' + t + ' 条' }"
      size="small"
      row-key="createdAt"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'customerName'"
          ><span style="font-weight: 500">{{
            record.customerName
          }}</span></template
        >
        <template v-if="column.key === 'createdAt'"
          ><span style="white-space: nowrap">{{
            record.createdAt
          }}</span></template
        >
        <template v-if="column.key === 'createdByName'"
          ><span style="color: #2563eb; white-space: nowrap">{{
            record.createdByName || "--"
          }}</span></template
        >
        <template v-if="column.key === 'summary'"
          ><span style="line-height: 1.6">{{ record.summary }}</span></template
        >
      </template>
    </a-table>
    <div
      v-if="reportRows.length === 0 && !reportLoading"
      style="text-align: center; padding: 40px; color: #94a3b8"
    >
      该月暂无跟进记录
    </div>
  </a-modal>
</template>

<script setup>
import { useDictStore } from "../stores/useDict";
const dictStore = useDictStore();
import { ref, reactive, onMounted, computed } from "vue";
import { message } from "ant-design-vue";
import { PlusOutlined, InboxOutlined } from "@ant-design/icons-vue";
import draggable from "vuedraggable";

const selectedRowKeys = ref([]);
const selectedRows = ref([]);
const batchStatusValue = ref(undefined);
const statusOptions = [
  { value: "contact", label: "接触中" },
  { value: "negotiation", label: "洽谈中" },
  { value: "deployed", label: "已上线" },
  { value: "failed", label: "转化失败" },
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
    await api.customers.batch({ ids: selectedRowKeys.value, action: "delete" });
    message.success("已删除");
    clearSelection();
    fetchCustomers();
  } catch (_) {
    message.error("批量删除失败");
  }
}
async function batchChangeStatus(val) {
  if (!val) return;
  try {
    await api.customers.batch({
      ids: selectedRowKeys.value,
      action: "stage",
      value: val,
    });
    message.success("已更新");
    clearSelection();
    fetchCustomers();
  } catch (_) {
    message.error("批量更新失败");
  }
}
import api from "../api";
import client from "../api/client";
import { extractData } from "../api/helpers";

const searchText = ref("");
const salesOptions = ref([]);
const modalVisible = ref(false);
const drawerVisible = ref(false);
const editingItem = ref({});
const savedCustomers = ref([]);

const form = reactive({
  name: "",
  manager: "",
  managerPhone: "",
  branch: "",
  isPaid: "0",
  salesPerson: "",
  systemInfo: "",
  otherPartners: [],
  notes: "",
  estimatedDate: "",
});
const newFollowup = reactive({
  date: "",
  method: "电话",
  summary: "",
  nextStep: "",
  nextStepDate: "",
});

const activeStage = ref(null);
const custViewMode = ref("kanban");

// ── 月报 ──
const reportVisible = ref(false);
const reportLoading = ref(false);
const reportYear = ref(new Date().getFullYear());
const reportMonth = ref(new Date().getMonth() + 1);
const reportRows = ref([]);
const reportTitle = computed(
  () => reportYear.value + "年" + reportMonth.value + "月 客户跟进月报",
);
const reportColumns = [
  { title: "日期", dataIndex: "createdAt", key: "createdAt", width: 110 },
  {
    title: "客户",
    dataIndex: "customerName",
    key: "customerName",
    width: 160,
    ellipsis: true,
  },
  {
    title: "跟进人",
    dataIndex: "createdByName",
    key: "createdByName",
    width: 80,
  },
  {
    title: "跟进内容",
    dataIndex: "summary",
    key: "summary",
    ellipsis: true,
  },
];

async function openMonthlyReport() {
  reportYear.value = new Date().getFullYear();
  reportMonth.value = new Date().getMonth() + 1;
  reportVisible.value = true;
  await fetchMonthlyReport();
}

async function fetchMonthlyReport() {
  reportLoading.value = true;
  try {
    const res = await api.customers.monthlyReport(
      reportYear.value,
      reportMonth.value,
    );
    reportRows.value = res.data?.rows || res.rows || [];
  } catch (e) {
    reportRows.value = [];
  } finally {
    reportLoading.value = false;
  }
}

function prevMonth() {
  if (reportMonth.value === 1) {
    reportMonth.value = 12;
    reportYear.value--;
  } else {
    reportMonth.value--;
  }
  fetchMonthlyReport();
}

function nextMonth() {
  if (reportMonth.value === 12) {
    reportMonth.value = 1;
    reportYear.value++;
  } else {
    reportMonth.value++;
  }
  fetchMonthlyReport();
}

const custTableCols = [
  { title: "客户名称", dataIndex: "name", width: 160 },
  { title: "客户经理", dataIndex: "manager", width: 80 },
  { title: "所属支行", dataIndex: "branch", width: 130 },
  { title: "营销阶段", key: "stage", width: 80 },
  { title: "是否收费", key: "isPaid", width: 70 },
  { title: "营销人员", dataIndex: "salesPerson", width: 80 },
  { title: "操作", key: "action", width: 60 },
];
const stages = reactive([
  { key: "contact", label: "接触中", color: "#2563eb", items: [] },
  { key: "negotiation", label: "洽谈中", color: "#7c3aed", items: [] },
  { key: "deployed", label: "已上线", color: "#16a34a", items: [] },
  { key: "failed", label: "转化失败", color: "#dc2626", items: [] },
]);

function groupByStage(list) {
  stages.forEach((s) => (s.items = []));
  list.forEach((item) => {
    const s = stages.find((x) => x.key === item.stage);
    if (s) s.items.push(item);
  });
}

async function fetchCustomers() {
  try {
    const res = await api.customers.list({ page: 1, limit: 200 });
    const data = extractData(res);
    savedCustomers.value = data;
    groupByStatus(data);
  } catch (e) {
    message.error("加载失败");
  }
}
function groupByStatus(list) {
  stages.forEach((s) => (s.items = []));
  list.forEach((item) => {
    const s = stages.find((x) => x.key === item.stage);
    if (s) s.items.push(item);
  });
}
async function onDragStage(evt, newStage) {
  if (evt.added) {
    const item = evt.added.element;
    item.stage = newStage;
    try {
      await api.customers.update(item._id, { stage: newStage });
      message.success(`已移至「${stageLabel(newStage)}」`);
    } catch (e) {
      message.error("更新失败");
      // Revert on failure
      item.stage =
        evt.added.oldIndex !== undefined
          ? savedCustomers.value.find((c) => c._id === item._id)?.stage ||
            item.stage
          : item.stage;
    }
  }
}

function onSearch(v) {
  if (!v) {
    groupByStatus(savedCustomers.value);
    return;
  }
  groupByStatus(
    savedCustomers.value.filter((c) =>
      c.name?.toLowerCase().includes(v.toLowerCase()),
    ),
  );
}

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
  const lines = importData.value.trim().split("\n");
  if (lines.length < 2) {
    message.warning("至少需要标题行+1条数据");
    return;
  }
  const headers = lines[0].split(",").map((h) => h.trim());
  const customers = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(",");
    const row = {};
    headers.forEach((h, j) => {
      row[h] = vals[j]?.trim();
    });
    if (!row["客户名称"]) continue;
    customers.push({
      name: row["客户名称"],
      manager: row["客户经理"],
      branch: row["所属支行"],
      stage: row["营销阶段"] || "contact",
      isPaid: row["是否收费"] === "是" || row["是否收费"] === "true",
      salesPerson: row["营销人员"],
      notes: row["备注"],
    });
  }
  try {
    await client.post("/customers/import", { customers });
    message.success(`导入${customers.length}个客户`);
    importVisible.value = false;
    fetchCustomers();
  } catch (e) {
    message.error("导入失败");
  }
}
function downloadTemplate() {
  const csv =
    "客户名称,客户经理,所属部门,营销阶段,是否收费,营销人员,备注\n示例客户,张三,总部,接触中,是,张三,测试";
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "客户导入模板.csv";
  a.click();
}

function stageColor(s) {
  return (
    {
      contact: "blue",
      negotiation: "purple",
      deployed: "green",
      failed: "red",
    }[s] || "default"
  );
}
function stageLabel(s) {
  return (
    {
      lead: "线索",
      contact: "接触中",
      negotiation: "洽谈中",
      deployed: "已上线",
      failed: "转化失败",
    }[s] || s
  );
}

function openDetail(item) {
  editingItem.value = { ...item, isPaid: item.isPaid ? "1" : "0" };
  drawerVisible.value = true;
}

async function saveDetail() {
  try {
    const item = editingItem.value;
    await api.customers.update(item._id, {
      name: item.name,
      manager: item.manager,
      managerPhone: item.managerPhone,
      branch: item.branch,
      stage: item.stage,
      isPaid: item.isPaid === "1" || item.isPaid === true,
      salesPerson: item.salesPerson,
      systemInfo: item.systemInfo,
      otherPartners: item.otherPartners,
      notes: item.notes,
    });
    message.success("已保存");
    drawerVisible.value = false;
    await fetchCustomers();
  } catch (e) {
    message.error("保存失败");
  }
}

async function saveField(field, value) {
  try {
    await api.customers.update(editingItem.value._id, { [field]: value });
  } catch (e) {}
}
async function deleteFollowup(index) {
  editingItem.value.followUps.splice(index, 1);
  try {
    await api.customers.update(editingItem.value._id, {
      followUps: editingItem.value.followUps,
    });
  } catch (e) {}
}
async function editFollowup(index) {
  try {
    await api.customers.update(editingItem.value._id, {
      followUps: editingItem.value.followUps,
    });
  } catch (e) {}
}

async function deleteCustomer() {
  message.warning("当前版本暂不支持删除客户，请使用禁用功能");
}

async function deleteCurrent() {
  try {
    await api.customers.delete(editingItem.value._id);
    message.success("已删除");
    drawerVisible.value = false;
    await fetchCustomers();
  } catch (e) {
    message.error("删除失败");
  }
}

async function transferToDeploy() {
  try {
    await api.customers.transferToDeploy(editingItem.value._id);
    message.success("已转入部署");
    drawerVisible.value = false;
    await fetchCustomers();
  } catch (e) {
    message.error("操作失败");
  }
}

async function markFailed() {
  const reason = prompt("请输入转化失败原因：");
  if (!reason) return;
  try {
    await api.customers.update(editingItem.value._id, {
      stage: "failed",
      failReason: reason,
    });
    message.success("已标记为转化失败");
    drawerVisible.value = false;
    await fetchCustomers();
  } catch (e) {
    message.error("操作失败");
  }
}

async function addFollowup() {
  if (!newFollowup.date || !newFollowup.summary) {
    message.warning("请填写日期和摘要");
    return;
  }
  try {
    const fmt = (d) => d?.format?.("YYYY-MM-DD") || d || "";
    const res = await api.customers.addFollowup(editingItem.value._id, {
      ...newFollowup,
      date: fmt(newFollowup.date),
      nextStepDate: fmt(newFollowup.nextStepDate),
    });
    const updated = res.data || res;
    editingItem.value.followUps =
      updated.followUps || editingItem.value.followUps;
    message.success("记录已添加");
    Object.assign(newFollowup, {
      date: "",
      method: "电话",
      summary: "",
      nextStep: "",
      nextStepDate: "",
    });
  } catch (e) {
    message.error("添加失败");
  }
}

async function openCreateModal() {
  Object.assign(form, {
    name: "",
    manager: "",
    managerPhone: "",
    branch: "",
    isPaid: "0",
    salesPerson: "",
    systemInfo: "",
    otherPartners: [],
    notes: "",
    estimatedDate: "",
  });
  modalVisible.value = true;
}
async function handleCreate() {
  if (!form.name || !form.branch) {
    message.warning("请填写客户名称和支行");
    return;
  }
  try {
    const fmt = (d) => d?.format?.("YYYY-MM-DD") || d || "";
    await api.customers.create({
      ...form,
      stage: "contact",
      estimatedMarketingDate: fmt(form.estimatedDate),
      firstContactDate: new Date().toISOString().slice(0, 10),
    });
    message.success("创建成功");
    modalVisible.value = false;
    Object.assign(form, {
      name: "",
      manager: "",
      managerPhone: "",
      branch: "",
      isPaid: "0",
      salesPerson: "",
      notes: "",
    });
    await fetchCustomers();
  } catch (e) {
    message.error("创建失败");
  }
}

onMounted(() => {
  dictStore.fetchDict();
  fetchCustomers();
  fetchSalesOptions();
});

async function fetchSalesOptions() {
  try {
    const res = await api.users.list();
    const users = extractData(res);
    salesOptions.value = users.map((u) => ({ value: u.name, label: u.name }));
  } catch (e) {
    /* ignore */
  }
}
</script>

<style scoped>
.cust-page {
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
  min-width: 200px;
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
  min-height: 60px;
}
.col-body::-webkit-scrollbar {
  width: 4px;
}
.ghost {
  opacity: 0.4;
  transform: rotate(2deg);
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

.cust-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.cust-card:hover {
  border-color: #1a3d7c;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.cust-card.transferred {
  background: #eff6ff;
  border-color: #93c5fd;
}
.cust-card.failed {
  border-color: #fecaca;
  background: #fef2f2;
}
.card-name {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 6px;
}
.card-info {
  display: flex;
  justify-content: space-between;
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  margin: 2px 0;
}
.card-stage {
  margin-top: 6px;
}
.card-tag {
  font-size: 10px;
  color: #16a34a;
  margin-top: 4px;
}
.fail-tag {
  color: #dc2626;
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
.drawer-cols {
  display: flex;
  gap: 24px;
}
.drawer-left {
  flex: 1;
  min-width: 0;
}
.drawer-right {
  flex: 1;
  min-width: 0;
  border-left: 1px solid var(--color-border);
  padding-left: 24px;
}
</style>
