<template>
  <div class="ops-page">
    <div class="action-bar">
      <a-button type="primary" @click="openCreateModal"
        ><plus-outlined /> 新增客户</a-button
      >
      <a-button @click="openImportModal">批量导入</a-button>
      <a-radio-group v-model:value="viewMode" button-style="solid" size="small">
        <a-radio-button value="card">卡片</a-radio-button>
        <a-radio-button value="table">列表</a-radio-button>
      </a-radio-group>
      <a-input-search
        v-model:value="searchText"
        placeholder="搜索客户..."
        style="width: 200px"
        allow-clear
        @search="
          (v) => {
            searchText = v;
            fetchOps(1);
          }
        "
      />
      <a-select
        v-model:value="filterBranch"
        placeholder="支行"
        allow-clear
        style="width: 160px"
        @change="applyFilters"
      >
        <a-select-option v-for="b in dictStore.branches" :key="b" :value="b">{{
          b
        }}</a-select-option>
      </a-select>
      <a-select
        v-model:value="filterPaid"
        placeholder="是否收费"
        allow-clear
        style="width: 120px"
        @change="applyFilters"
      >
        <a-select-option value="1">收费</a-select-option>
        <a-select-option value="0">免费</a-select-option>
      </a-select>
      <a-select
        v-model:value="filterStatus"
        placeholder="运行状态"
        allow-clear
        style="width: 120px"
        @change="applyFilters"
      >
        <a-select-option value="normal">正常</a-select-option>
        <a-select-option value="warning">需关注</a-select-option>
        <a-select-option value="abnormal">异常</a-select-option>
      </a-select>
      <a-select
        v-model:value="filter1p1"
        placeholder="是否1+1"
        allow-clear
        style="width: 110px"
        @change="applyFilters"
      >
        <a-select-option value="1">是（1+1）</a-select-option>
        <a-select-option value="0">否</a-select-option>
      </a-select>
      <a-select
        v-model:value="filterActive"
        placeholder="是否活跃"
        allow-clear
        style="width: 110px"
        @change="applyFilters"
      >
        <a-select-option value="1">活跃</a-select-option>
        <a-select-option value="0">不活跃</a-select-option>
      </a-select>
      <a-select
        v-model:value="filterYear"
        placeholder="上线年份"
        allow-clear
        style="width: 110px"
        @change="applyFilters"
      >
        <a-select-option v-for="y in yearOptions" :key="y" :value="String(y)">{{
          y
        }}</a-select-option>
      </a-select>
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

    <a-table
      v-if="viewMode === 'table'"
      :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
      :columns="tableColumns"
      :data-source="filteredData"
      :pagination="{
        current: opsPagination.current,
        pageSize: opsPagination.pageSize,
        total: opsPagination.total,
        showSizeChanger: true,
        showQuickJumper: true,
        showTotal: (t) => '共 ' + t + ' 条',
      }"
      row-key="_id"
      size="small"
      :scroll="{ x: 1000 }"
      @change="
        (pg) => {
          opsPagination.pageSize = pg.pageSize;
          fetchOps(pg.current);
        }
      "
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'isPaid'"
          ><span
            :style="{
              color: record.isPaid ? '#2563eb' : '#9ca3af',
              fontWeight: record.isPaid ? 500 : 400,
            }"
            >{{ record.isPaid ? "收费" : "免费" }}</span
          ></template
        >
        <template v-if="column.key === 'status'">
          <span class="status-dot" :class="record.status"></span>
          <a-select
            v-model:value="record.status"
            size="small"
            style="width: 80px"
            @change="(v) => changeStatus(record, v)"
            :bordered="false"
          >
            <a-select-option value="normal">正常</a-select-option>
            <a-select-option value="warning">需关注</a-select-option>
            <a-select-option value="abnormal">异常</a-select-option>
          </a-select>
        </template>
        <template v-if="column.key === 'action'"
          ><a @click="openDetail(record)">详情</a></template
        >
      </template>
    </a-table>

    <!-- Card View -->
    <div
      v-if="viewMode === 'card'"
      style="display: flex; flex-direction: column; flex: 1; min-height: 0"
    >
      <div
        class="card-grid"
        style="flex: 1; overflow-y: auto; padding-bottom: 8px"
      >
        <div
          class="ops-card"
          v-for="item in filteredData"
          :key="item._id"
          @click="openDetail(item)"
        >
          <div class="card-top-row">
            <span class="card-name">{{ item.customerName }}</span>
            <a-tag
              v-if="item.isOnePlusOne"
              color="blue"
              size="small"
              style="margin-left: auto"
              >1+1</a-tag
            >
            <a-tag v-if="item.isActive" color="green" size="small">活跃</a-tag>
            <span class="status-dot" :class="item.status"></span>
            <a-tag :color="statusColor(item.status)" size="small">{{
              statusLabel(item.status)
            }}</a-tag>
          </div>
          <div class="card-info-row">
            <span>{{ item.branch || "--" }}</span
            ><span :style="{ color: item.isPaid ? '#2563eb' : '#64748b' }">{{
              item.isPaid ? "收费" : "免费"
            }}</span>
          </div>
          <div class="card-info-row">
            <span>{{ item.customerManager || "--" }}</span
            ><span>{{ fmtGoLive(item.goLiveDate) }}</span>
          </div>
          <div class="card-info-row" v-if="item.adminA || item.adminB">
            <span
              >管理员：{{
                [item.adminA, item.adminB].filter(Boolean).join("、")
              }}</span
            >
          </div>
          <div class="card-info-row" v-if="item.serviceConnections?.length">
            <span
              >{{ item.serviceConnections.slice(0, 5).join("、")
              }}<template v-if="item.serviceConnections.length > 5"
                >等{{ item.serviceConnections.length }}家</template
              ></span
            >
          </div>
          <div class="card-footer">
            <span>台账 {{ (item.ledgers || []).length }}条</span
            ><span v-if="item.lastCheckDate"
              >巡检 {{ item.lastCheckDate }}</span
            >
          </div>
        </div>
      </div>
      <a-pagination
        v-if="opsPagination.total > 100"
        :current="opsPagination.current"
        :pageSize="100"
        :total="opsPagination.total"
        :showTotal="(t) => '共 ' + t + ' 条'"
        @change="(p) => fetchOps(p)"
        style="padding: 8px 0; text-align: center; flex-shrink: 0"
      />
    </div>

    <!-- Detail Drawer -->
    <a-drawer
      v-model:open="drawerVisible"
      :title="editingItem.customerName || '客户详情'"
      width="800px"
    >
      <div v-if="editingItem._id" class="drawer-scroll">
        <div class="drawer-cols">
          <div class="drawer-left">
            <a-form layout="vertical" style="margin-top: 12px">
              <div class="info-sect">基本信息</div>
              <a-form-item label="客户名称"
                ><a-input v-model:value="editingItem.customerName"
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
              <a-form-item label="上线时间"
                ><a-input
                  v-model:value="editingItem.goLiveDate"
                  placeholder="YYYY-MM 或 完整日期"
              /></a-form-item>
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
                  ><a-form-item label="运行状态"
                    ><a-select v-model:value="editingItem.status"
                      ><a-select-option value="normal">正常</a-select-option
                      ><a-select-option value="warning">需关注</a-select-option
                      ><a-select-option value="abnormal"
                        >异常</a-select-option
                      ></a-select
                    ></a-form-item
                  ></a-col
                ></a-row
              >
              <div
                style="
                  display: flex;
                  gap: 16px;
                  align-items: center;
                  margin-bottom: 16px;
                "
              >
                <span style="font-weight: 500; font-size: var(--text-sm)"
                  >1+1</span
                >
                <a-tag :color="editingItem.isOnePlusOne ? 'blue' : 'default'">{{
                  editingItem.isOnePlusOne ? "是 (≥2家服务接入)" : "否"
                }}</a-tag>
                <span style="font-weight: 500; font-size: var(--text-sm)"
                  >活跃</span
                >
                <a-switch
                  v-model:checked="editingItem.isActive"
                  @change="quickSave('isActive', editingItem.isActive)"
                  checked-children="活跃"
                  un-checked-children="不活跃"
                />
              </div>
              <a-row :gutter="12"
                ><a-col :span="12"
                  ><a-form-item label="管理员A"
                    ><a-input
                      v-model:value="editingItem.adminA" /></a-form-item></a-col
                ><a-col :span="12"
                  ><a-form-item label="管理员B"
                    ><a-input
                      v-model:value="editingItem.adminB" /></a-form-item></a-col
              ></a-row>
              <div class="info-sect">服务接入情况</div>
              <a-form-item>
                <a-select
                  mode="tags"
                  v-model:value="editingItem.serviceConnections"
                  placeholder="输入银行名回车添加"
                >
                  <a-select-option
                    v-for="b in dictStore.partners"
                    :key="b"
                    :value="b"
                    >{{ b }}</a-select-option
                  >
                </a-select>
              </a-form-item>
              <div class="info-sect">ERP系统</div>
              <a-form-item>
                <a-select
                  mode="tags"
                  v-model:value="editingItem.erpSystems"
                  placeholder="输入ERP系统回车添加"
                >
                  <a-select-option
                    v-for="v in dictStore.erpVendors"
                    :key="v"
                    :value="v"
                    >{{ v }}</a-select-option
                  >
                </a-select>
              </a-form-item>
              <a-form-item label="使用情况"
                ><a-textarea v-model:value="editingItem.usageInfo" :rows="2"
              /></a-form-item>
            </a-form>
          </div>
          <div class="drawer-right">
            <div class="ledger-section">
              <div class="info-sect">
                运维台账 ({{ (editingItem.ledgers || []).length }})
              </div>
              <a-timeline style="margin-top: 8px">
                <a-timeline-item
                  v-for="(l, i) in (editingItem.ledgers || []).slice(
                    0,
                    ledgerLimit,
                  )"
                  :key="i"
                >
                  <div style="display: flex; align-items: center; gap: 8px">
                    <span style="font-size: 11px; color: #6b7280">{{
                      l.createdAt?.slice(0, 10) || l.date
                    }}</span>
                    <span
                      v-if="l.createdByName"
                      style="font-size: 11px; color: #2563eb; font-weight: 500"
                      >{{ l.createdByName }}</span
                    >
                    <span
                      style="cursor: pointer; color: #94a3b8"
                      @click="l._editing = !l._editing"
                      >{{ l._editing ? "保存" : "编辑" }}</span
                    >
                    <a-popconfirm title="确认删除？" @confirm="deleteLedger(i)"
                      ><span style="cursor: pointer; color: #94a3b8"
                        >✕</span
                      ></a-popconfirm
                    >
                  </div>
                  <div
                    style="font-size: 13px; margin: 2px 0"
                    v-if="!l._editing"
                  >
                    {{ l.content }}
                  </div>
                  <a-input
                    v-else
                    v-model:value="l.content"
                    size="small"
                    style="margin: 2px 0"
                    @blur="
                      l._editing = false;
                      editLedger(i, 'content', l.content);
                    "
                  />
                  <a-tag
                    v-for="t in l.tags || []"
                    :key="t"
                    size="small"
                    style="margin-right: 4px"
                    >{{ tagLabel(t) }}</a-tag
                  >
                </a-timeline-item>
              </a-timeline>
              <a-button
                v-if="(editingItem.ledgers || []).length > ledgerLimit"
                type="link"
                size="small"
                @click="ledgerLimit = ledgerLimit === 3 ? 999 : 3"
                style="padding: 0"
                >{{ ledgerLimit === 3 ? "展开全部" : "收起" }}</a-button
              >
              <a-form layout="vertical" style="margin-top: 12px">
                <a-form-item
                  ><a-textarea
                    v-model:value="newLedger.content"
                    :rows="2"
                    placeholder="输入台账内容..."
                /></a-form-item>
                <a-form-item>
                  <div
                    style="
                      display: flex;
                      justify-content: space-between;
                      align-items: center;
                    "
                  >
                    <a-checkbox-group v-model:value="newLedger.tags"
                      ><a-checkbox value="check">巡检</a-checkbox
                      ><a-checkbox value="maintain">维护</a-checkbox
                      ><a-checkbox value="issue">需求跟进</a-checkbox
                      ><a-checkbox value="other"
                        >回访</a-checkbox
                      ></a-checkbox-group
                    >
                    <a-button type="primary" size="small" @click="addLedger"
                      >添加</a-button
                    >
                  </div>
                </a-form-item>
              </a-form>
            </div>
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

  <!-- Create Modal -->
  <a-modal
    v-model:open="modalCreateVisible"
    title="新增存量客户"
    @ok="handleCreate"
    width="480px"
  >
    <a-form layout="vertical">
      <a-form-item label="客户名称" required
        ><a-input v-model:value="createForm.customerName"
      /></a-form-item>
      <a-row :gutter="12"
        ><a-col :span="12"
          ><a-form-item label="客户经理"
            ><a-input
              v-model:value="createForm.customerManager" /></a-form-item></a-col
        ><a-col :span="12"
          ><a-form-item label="所属支行"
            ><a-select
              v-model:value="createForm.branch"
              mode="combobox"
              placeholder="选择或输入"
              :options="dictStore.branches.map((b) => ({ value: b, label: b }))"
              show-search /></a-form-item></a-col
      ></a-row>
      <a-row :gutter="12"
        ><a-col :span="12"
          ><a-form-item label="是否收费"
            ><a-select v-model:value="createForm.isPaid"
              ><a-select-option value="1">收费</a-select-option
              ><a-select-option value="0">免费</a-select-option></a-select
            ></a-form-item
          ></a-col
        ><a-col :span="12"
          ><a-form-item label="上线时间"
            ><a-date-picker
              v-model:value="createForm.goLiveDate"
              picker="month"
              style="width: 100%"
              placeholder="选择月份" /></a-form-item></a-col
      ></a-row>
      <a-row :gutter="12"
        ><a-col :span="12"
          ><a-form-item label="管理员A"
            ><a-input v-model:value="createForm.adminA" /></a-form-item></a-col
        ><a-col :span="12"
          ><a-form-item label="管理员B"
            ><a-input v-model:value="createForm.adminB" /></a-form-item></a-col
      ></a-row>
      <a-form-item label="服务接入情况"
        ><a-select
          v-model:value="createForm.serviceConnections"
          mode="tags"
          placeholder="输入银行名回车添加"
          :options="dictStore.banks.map((b) => ({ value: b, label: b }))"
      /></a-form-item>
    </a-form>
  </a-modal>

  <!-- Import Modal -->
  <a-modal
    v-model:open="modalImportVisible"
    title="批量导入存量客户"
    @ok="handleImport"
    width="640px"
  >
    <p style="color: #6b7280; margin-bottom: 12px">
      上传 CSV 文件（逗号分隔，UTF-8编码），或直接粘贴数据。
    </p>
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
      placeholder="客户名称,客户经理,所属部门,是否收费,上线时间,运行状态,管理员A,管理员B,合作伙伴,使用情况,最近巡检,最近巡检人
Example Tech,张三,总部,是,2025-03,正常,王会计,李主管,Partner A;Partner B,运行正常,2026-06-10,张三"
    />
    <a-divider />
    <a href="/存量管理导入模板.csv" download style="font-size: 12px"
      >下载导入模板.csv</a
    >
  </a-modal>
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
        <template v-if="column.key === 'content'"
          ><span style="line-height: 1.6">{{ record.content }}</span></template
        >
      </template>
    </a-table>
    <div
      v-if="reportRows.length === 0 && !reportLoading"
      style="text-align: center; padding: 40px; color: #94a3b8"
    >
      该月暂无台账记录
    </div>
  </a-modal>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { message } from "ant-design-vue";
import { PlusOutlined, InboxOutlined } from "@ant-design/icons-vue";
import { useDictStore } from "../stores/useDict";
const selectedRowKeys = ref([]);
const selectedRows = ref([]);
const batchStatusValue = ref(undefined);
const statusOptions = [
  { value: "normal", label: "正常" },
  { value: "warning", label: "需关注" },
  { value: "abnormal", label: "异常" },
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
    await api.ops.batch({ ids: selectedRowKeys.value, action: "delete" });
    message.success("已删除");
    clearSelection();
    fetchOps();
  } catch (_) {
    message.error("批量删除失败");
  }
}
async function batchChangeStatus(val) {
  if (!val) return;
  try {
    await api.ops.batch({
      ids: selectedRowKeys.value,
      action: "status",
      value: val,
    });
    message.success("已更新");
    clearSelection();
    fetchOps();
  } catch (_) {
    message.error("批量更新失败");
  }
}

import api from "../api";
import { extractData, extractPagination } from "../api/helpers";

const dictStore = useDictStore();

const searchText = ref("");
const filterBranch = ref(undefined);
const filterPaid = ref(undefined);
const filterStatus = ref(undefined);
const filter1p1 = ref(undefined);
const filterActive = ref(undefined);
const filterYear = ref(undefined);

// ── 月报 ──
const reportVisible = ref(false);
const reportLoading = ref(false);
const reportYear = ref(new Date().getFullYear());
const reportMonth = ref(new Date().getMonth() + 1);
const reportRows = ref([]);
const reportTitle = computed(
  () => reportYear.value + "年" + reportMonth.value + "月 运维台账月报",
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
    title: "记录人",
    dataIndex: "createdByName",
    key: "createdByName",
    width: 80,
  },
  { title: "记录内容", dataIndex: "content", key: "content", ellipsis: true },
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
    const res = await api.ops.monthlyReport(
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
const yearOptions = computed(() => {
  const years = new Set();
  opsData.value.forEach((c) => {
    if (c.goLiveDate) {
      const m = c.goLiveDate.match(/20\d{2}/);
      if (m) years.add(m[0]);
    }
  });
  return [...years].sort().reverse();
});
const viewMode = ref("card");
const drawerVisible = ref(false);
const isEditing = ref(false);
const editingItem = ref({});
const ledgerLimit = ref(3);
const modalImportVisible = ref(false);
const modalCreateVisible = ref(false);
const importData = ref("");
const importFileName = ref("");

function handleFileUpload(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    importData.value = e.target.result;
    importFileName.value = file.name;
  };
  reader.readAsText(file, "UTF-8");
  return false; // prevent auto upload
}
const opsData = ref([]);

const newLedger = reactive({ content: "", tags: [] });
const createForm = reactive({
  customerName: "",
  customerManager: "",
  branch: undefined,
  isPaid: "0",
  isActive: false,
  goLiveDate: "",
  adminA: "",
  adminB: "",
  serviceConnections: [],
});

const tableColumns = [
  { title: "客户名称", dataIndex: "customerName", width: 160 },
  { title: "客户经理", dataIndex: "customerManager", width: 80 },
  { title: "所属支行", dataIndex: "branch", width: 130 },
  { title: "是否收费", key: "isPaid", width: 80 },
  { title: "上线时间", dataIndex: "goLiveDate", width: 100 },
  { title: "运行状态", key: "status", width: 140 },
  { title: "管理员A", dataIndex: "adminA", width: 80 },
  { title: "管理员B", dataIndex: "adminB", width: 80 },
  { title: "对接服务", dataIndex: "bankStr", width: 120 },
  { title: "最近巡检", dataIndex: "lastCheckDate", width: 100 },
  { title: "操作", key: "action", width: 60 },
];

const filteredData = computed(() => {
  let d = opsData.value;
  if (filterPaid.value !== undefined && filterPaid.value !== null)
    d = d.filter((c) => c.isPaid === (filterPaid.value === "1"));
  if (filter1p1.value !== undefined && filter1p1.value !== null)
    d = d.filter((c) => c.isOnePlusOne === (filter1p1.value === "1"));
  if (filterActive.value !== undefined && filterActive.value !== null)
    d = d.filter((c) => c.isActive === (filterActive.value === "1"));
  if (filterYear.value)
    d = d.filter((c) => (c.goLiveDate || "").includes(filterYear.value));
  return d.map((item) => ({
    ...item,
    bankStr: (item.serviceConnections || []).join("、") || "--",
  }));
});

function fmtGoLive(d) {
  if (!d) return "--";
  if (typeof d === "string" && d.includes("T")) return d.slice(0, 10);
  return d;
}
function statusColor(s) {
  return (
    { normal: "green", warning: "orange", abnormal: "red" }[s] || "default"
  );
}
function statusLabel(s) {
  return { normal: "正常", warning: "需关注", abnormal: "异常" }[s] || s;
}
function tagLabel(t) {
  return (
    { check: "巡检", maintain: "维护", issue: "需求跟进", other: "回访" }[t] ||
    t
  );
}

function applyFilters() {
  fetchOps(1);
}

async function quickSave(field, value) {
  try {
    await api.ops.update(editingItem.value._id, { [field]: value });
  } catch (e) {
    message.error("保存失败");
  }
}

onMounted(() => {
  dictStore.fetchDict();
  fetchOps();
});

const opsPagination = ref({ current: 1, pageSize: 20, total: 0 });
async function fetchOps(page = 1) {
  try {
    const limit =
      viewMode.value === "card" ? 100 : opsPagination.value.pageSize;
    const params = { page, limit };
    if (filterBranch.value) params.branch = filterBranch.value;
    if (filterPaid.value !== undefined && filterPaid.value !== null)
      params.isPaid = filterPaid.value === "1";
    if (filterStatus.value) params.status = filterStatus.value;
    if (searchText.value) params.search = searchText.value;
    if (filterActive.value !== undefined && filterActive.value !== null)
      params.isActive = filterActive.value === "1";
    if (filter1p1.value !== undefined && filter1p1.value !== null)
      params.onePlusOne = filter1p1.value === "1";
    if (filterYear.value && !params.search) params.search = filterYear.value;
    const res = await api.ops.list(params);
    opsData.value = extractData(res);
    const pg = extractPagination(res);
    opsPagination.value = {
      current: pg.page || page,
      pageSize: pg.limit || 20,
      total: pg.total || 0,
    };
  } catch (e) {
    message.error("加载失败");
  }
}

function openDetail(item) {
  editingItem.value = { ...item, isPaid: item.isPaid ? "1" : "0" };
  if (!editingItem.value.serviceConnections)
    editingItem.value.serviceConnections = [];
  isEditing.value = false;
  ledgerLimit.value = 3;
  drawerVisible.value = true;
}

async function saveDetail() {
  try {
    const item = editingItem.value;
    await api.ops.update(item._id, {
      customerName: item.customerName,
      customerManager: item.customerManager,
      branch: item.branch,
      isPaid: item.isPaid === "1" || item.isPaid === true,
      goLiveDate: item.goLiveDate,
      status: item.status,
      adminA: item.adminA,
      adminB: item.adminB,
      serviceConnections: item.serviceConnections,
      erpSystems: item.erpSystems,
      usageInfo: item.usageInfo,
    });
    message.success("已保存");
    isEditing.value = false;
    drawerVisible.value = false;
    await fetchOps();
  } catch (e) {
    message.error("保存失败");
  }
}

async function changeStatus(record, newStatus) {
  try {
    await api.ops.update(record._id, { status: newStatus });
    message.success("状态已更新");
  } catch (e) {
    message.error("更新失败");
  }
}

async function deleteCurrent() {
  try {
    await api.ops.delete(editingItem.value._id);
    message.success("已删除");
    drawerVisible.value = false;
    await fetchOps();
  } catch (e) {
    message.error("删除失败");
  }
}

async function addLedger() {
  if (!newLedger.content) {
    message.warning("请输入台账内容");
    return;
  }
  try {
    const res = await api.ops.addLedger(editingItem.value._id, {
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
async function deleteLedger(index) {
  editingItem.value.ledgers.splice(index, 1);
  try {
    await api.ops.update(editingItem.value._id, {
      ledgers: editingItem.value.ledgers,
    });
  } catch (e) {
    message.error("删除失败");
  }
}
async function editLedger(index, field, value) {
  editingItem.value.ledgers[index][field] = value;
  try {
    await api.ops.update(editingItem.value._id, {
      ledgers: editingItem.value.ledgers,
    });
  } catch (e) {}
}

function openCreateModal() {
  Object.assign(createForm, {
    customerName: "",
    customerManager: "",
    branch: undefined,
    isPaid: "0",
    goLiveDate: "",
    adminA: "",
    adminB: "",
    serviceConnections: [],
  });
  modalCreateVisible.value = true;
}

async function handleCreate() {
  if (!createForm.customerName) {
    message.warning("请填写客户名称");
    return;
  }
  try {
    await api.ops.create({ ...createForm, status: "normal" });
    message.success("创建成功");
    modalCreateVisible.value = false;
    await fetchOps();
  } catch (e) {
    message.error("创建失败");
  }
}
function openImportModal() {
  modalImportVisible.value = true;
  importData.value = "";
  importFileName.value = "";
}

async function handleImport() {
  if (!importData.value) {
    message.warning("请先粘贴CSV数据");
    return;
  }
  const lines = importData.value.split("\n").filter((l) => l.trim());
  if (lines.length < 2) {
    message.warning("至少需要标题行+1条数据");
    return;
  }
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^﻿/, ""));
  const customers = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(",");
    if (vals.every((v) => !v || !v.trim())) continue; // skip empty rows
    const row = {};
    headers.forEach((h, j) => {
      row[h] = vals[j]?.trim();
    });
    if (!row["客户名称"]) continue; // skip rows without customer name
    customers.push({
      customerName: row["客户名称"],
      customerManager: row["客户经理"] || "",
      branch: row["所属支行"] || "",
      isPaid: row["是否收费"] === "是" || row["是否收费"] === "收费",
      goLiveDate: row["上线时间"] || "",
      status:
        row["运行状态"] === "需关注"
          ? "warning"
          : row["运行状态"] === "异常"
            ? "abnormal"
            : "normal",
      adminA: row["管理员A"] || "",
      adminB: row["管理员B"] || "",
      serviceConnections: (row["服务接入情况"] || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      usageInfo: row["使用情况"] || "",
      lastCheckDate: row["最近巡检"] || "",
    });
  }
  try {
    await api.ops.bulkImport({ customers });
    message.success(`成功导入 ${customers.length} 个客户`);
    modalImportVisible.value = false;
    importData.value = "";
    await fetchOps();
  } catch (e) {
    message.error("导入失败");
  }
}
</script>

<style scoped>
.ops-page {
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
  flex-wrap: wrap;
}

.status-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
}
.status-dot.normal {
  background: #16a34a;
}
.status-dot.warning {
  background: #ea580c;
}
.status-dot.abnormal {
  background: #dc2626;
}

.info-view {
  padding: 8px 0;
}
.info-sect {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 8px;
  border-bottom: 1px solid #e5e7eb;
  padding-bottom: 4px;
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
.ledger-section {
  margin-top: 16px;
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

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.ops-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 14px;
  cursor: pointer;
  transition: all 0.15s;
}
.ops-card:hover {
  border-color: #1a3d7c;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.card-top-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.card-name {
  font-size: 14px;
  font-weight: 600;
}
.card-info-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #6b7280;
  margin: 4px 0;
}
.card-footer {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #64748b;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #f3f4f6;
}
</style>
