<template>
  <div class="partners-page">
    <!-- ===== Top Action Bar ===== -->
    <div class="action-bar">
      <a-button type="primary" @click="openCreate">+ 新增服务</a-button>
      <a-input-search
        v-model:value="searchText"
        placeholder="搜索服务..."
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
      <a @click="clearSelection" style="font-size: 12px; margin-left: 8px"
        >取消</a
      >
    </div>

    <!-- Card View -->
    <a-row v-if="viewMode === 'card'" :gutter="[16, 16]" class="cards-grid">
      <a-col :span="8" v-for="partner in filteredList" :key="partner._id">
        <a-card size="small" class="partner-card" hoverable>
          <!-- Header -->
          <div class="partner-header" @click="toggleExpand(partner._id)">
            <div
              class="partner-icon"
              :style="{ background: partner.icon || '#1890ff' }"
            >
              <span style="font-size: 20px">🏦</span>
            </div>
            <div class="partner-info">
              <div class="partner-name">{{ partner.name }}</div>
              <div class="partner-count">
                接入次数: <b>{{ partner.accessCount || 0 }}</b>
              </div>
            </div>
            <div
              class="expand-icon"
              :class="{ expanded: expandedIds.has(partner._id) }"
            >
              <span>{{ expandedIds.has(partner._id) ? "▲" : "▼" }}</span>
            </div>
          </div>

          <!-- Expandable Body -->
          <div v-if="expandedIds.has(partner._id)" class="partner-body">
            <a-divider style="margin: 8px 0" />

            <!-- 对接步骤 -->
            <div class="section" v-if="(partner.procedure || []).length">
              <div class="section-title">对接步骤</div>
              <div
                v-for="(step, idx) in partner.procedure"
                :key="idx"
                class="procedure-step"
              >
                <span class="step-num">{{ idx + 1 }}</span>
                <span class="step-text"
                  >{{ step.step }}. {{ step.content }}</span
                >
              </div>
            </div>

            <!-- 启动路径 -->
            <div class="section" v-if="partner.launchPath">
              <div class="section-title">启动路径</div>
              <div class="section-content">{{ partner.launchPath }}</div>
            </div>

            <!-- 常见问题 -->
            <div class="section" v-if="(partner.problems || []).length">
              <div class="section-title">常见问题</div>
              <div
                v-for="(p, idx) in partner.problems"
                :key="idx"
                class="problem-item"
              >
                {{ idx + 1 }}. {{ p }}
              </div>
            </div>

            <!-- 相关物料 -->
            <div class="section" v-if="(partner.relatedMaterials || []).length">
              <div class="section-title">相关物料</div>
              <div v-for="(m, idx) in partner.relatedMaterials" :key="idx">
                <a-button
                  type="link"
                  size="small"
                  @click="handleMaterialClick(m)"
                  >{{ m }}</a-button
                >
              </div>
            </div>

            <!-- Edit Button -->
            <div style="margin-top: 12px; text-align: right">
              <a-button size="small" @click="openEdit(partner)">编辑</a-button>
              <a-popconfirm
                title="确认删除？"
                @confirm="deleteCurrent(partner._id)"
              >
                <a-button danger size="small" style="margin-left: 8px"
                  >删除</a-button
                >
              </a-popconfirm>
            </div>
          </div>
        </a-card>
      </a-col>
    </a-row>

    <!-- Table View -->
    <a-table
      v-if="viewMode === 'table'"
      :row-selection="{ selectedRowKeys, onChange: onSelectChange }"
      :columns="tableCols"
      :data-source="filteredList"
      :pagination="{
        pageSize: 20,
        total: partnerPagination.total,
        showSizeChanger: true,
        showTotal: (t) => '共 ' + t + ' 条',
      }"
      row-key="_id"
      size="small"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'actions'">
          <a @click="openEdit(record)">编辑</a>
          <a-divider type="vertical" />
          <a-popconfirm title="确认删除？" @confirm="deleteCurrent(record._id)"
            ><a style="color: #dc2626">删除</a></a-popconfirm
          >
        </template>
      </template>
    </a-table>

    <!-- Empty State -->
    <div
      v-if="!loading && list.length === 0"
      style="text-align: center; padding: 60px 0; color: #bfbfbf"
    >
      暂无服务数据，请点击"新增服务"添加
    </div>

    <!-- ===== 2. New/Edit Partner Modal ===== -->
    <a-modal
      :title="isEditing ? '编辑服务' : '新增服务'"
      :open="modalVisible"
      :width="640"
      :confirm-loading="saveLoading"
      @ok="handleSave"
      @cancel="modalVisible = false"
    >
      <a-form :model="formData" layout="vertical" size="small">
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="服务名称" required>
              <a-input
                v-model:value="formData.name"
                placeholder="请输入服务名称"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="图标颜色">
              <a-input v-model:value="formData.icon" placeholder="如 #1890ff" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="启动路径">
              <a-input
                v-model:value="formData.launchPath"
                placeholder="启动路径或URL"
              />
            </a-form-item>
          </a-col>

          <!-- 对接步骤 -->
          <a-col :span="24">
            <a-form-item label="对接步骤">
              <div
                v-for="(step, idx) in formData.procedure"
                :key="idx"
                class="dynamic-item"
              >
                <a-input
                  v-model:value="formData.procedure[idx]"
                  :placeholder="`步骤 ${idx + 1}`"
                  style="flex: 1"
                />
                <a-button
                  type="link"
                  danger
                  size="small"
                  @click="removeProcedure(idx)"
                  >删除</a-button
                >
              </div>
              <a-button
                type="dashed"
                size="small"
                block
                @click="addProcedure"
                style="margin-top: 4px"
              >
                + 添加步骤
              </a-button>
            </a-form-item>
          </a-col>

          <!-- 常见问题 -->
          <a-col :span="24">
            <a-form-item label="常见问题">
              <div
                v-for="(p, idx) in formData.problems"
                :key="idx"
                class="dynamic-item"
              >
                <a-input
                  v-model:value="formData.problems[idx]"
                  :placeholder="`问题 ${idx + 1}`"
                  style="flex: 1"
                />
                <a-button
                  type="link"
                  danger
                  size="small"
                  @click="removeProblem(idx)"
                  >删除</a-button
                >
              </div>
              <a-button
                type="dashed"
                size="small"
                block
                @click="addProblem"
                style="margin-top: 4px"
              >
                + 添加问题
              </a-button>
            </a-form-item>
          </a-col>

          <a-col :span="24">
            <a-form-item label="相关物料">
              <a-select
                v-model:value="formData.relatedMaterials"
                mode="tags"
                placeholder="输入物料名称后按回车添加"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { message } from "ant-design-vue";

const selectedRowKeys = ref([]);
const selectedRows = ref([]);
const batchStatusValue = ref(undefined);
const statusOptions = [];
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
    await api.partners.batch({ ids: selectedRowKeys.value, action: "delete" });
    message.success("已删除");
    clearSelection();
    fetchList();
  } catch (_) {
    message.error("批量删除失败");
  }
}
async function batchChangeStatus(val) {
  if (!val) return;
  try {
    await api.partners.batch({
      ids: selectedRowKeys.value,
      action: "status",
      value: val,
    });
    message.success("已更新");
    clearSelection();
    fetchList();
  } catch (_) {
    message.error("批量更新失败");
  }
}
import api from "../api";
import { extractData, extractPagination } from "../api/helpers";

// ===== Data =====
const list = ref([]);
const searchText = ref("");
const viewMode = ref("card");
const filteredList = computed(() => {
  if (!searchText.value) return list.value;
  return list.value.filter((b) => b.name?.includes(searchText.value));
});
const tableCols = [
  { title: "服务名称", dataIndex: "name", width: 160 },
  { title: "接入次数", dataIndex: "accessCount", width: 100 },
  { title: "启动路径", dataIndex: "launchPath" },
  { title: "操作", key: "actions", width: 130 },
];
const loading = ref(false);
const expandedIds = ref(new Set());
const modalVisible = ref(false);
const isEditing = ref(false);
const saveLoading = ref(false);
const editingPartner = ref(null);

const formData = reactive({
  name: "",
  icon: "#1890ff",
  launchPath: "",
  procedure: [],
  problems: [],
  relatedMaterials: [],
});

// ===== Methods =====
function resetForm() {
  formData.name = "";
  formData.icon = "#1890ff";
  formData.launchPath = "";
  formData.procedure = [];
  formData.problems = [];
  formData.relatedMaterials = [];
}

function addProcedure() {
  formData.procedure.push("");
}

function removeProcedure(idx) {
  formData.procedure.splice(idx, 1);
}

function addProblem() {
  formData.problems.push("");
}

function removeProblem(idx) {
  formData.problems.splice(idx, 1);
}

function toggleExpand(id) {
  const newSet = new Set(expandedIds.value);
  if (newSet.has(id)) {
    newSet.delete(id);
  } else {
    newSet.add(id);
  }
  expandedIds.value = newSet;
}

async function deleteCurrent(id) {
  try {
    await api.partners.delete(id);
    message.success("已删除");
    await fetchList();
  } catch (e) {
    message.error("删除失败");
  }
}

// ===== Fetch =====
const partnerPagination = ref({ total: 0 });
async function fetchList() {
  loading.value = true;
  try {
    const res = await api.partners.list({ page: 1, limit: 200 });
    const data = extractData(res);
    list.value = Array.isArray(data) ? data : [];
    const pg = extractPagination(res);
    partnerPagination.value = { total: pg.total || list.value.length };
  } catch (e) {
    message.error("获取服务列表失败");
  } finally {
    loading.value = false;
  }
}

// ===== Create / Edit =====
function openCreate() {
  isEditing.value = false;
  editingPartner.value = null;
  resetForm();
  modalVisible.value = true;
}

function openEdit(partner) {
  isEditing.value = true;
  editingPartner.value = partner;
  formData.name = partner.name || "";
  formData.icon = partner.icon || "#1890ff";
  formData.launchPath = partner.launchPath || "";
  formData.procedure = (partner.procedure || []).map((s) =>
    typeof s === "object" ? s.content || "" : s,
  );
  formData.problems = [...(partner.problems || [])];
  formData.relatedMaterials = [...(partner.relatedMaterials || [])];
  modalVisible.value = true;
}

async function handleSave() {
  if (!formData.name.trim()) {
    message.warning("请输入服务名称");
    return;
  }
  saveLoading.value = true;
  try {
    const payload = {
      name: formData.name,
      icon: formData.icon,
      launchPath: formData.launchPath,
      procedure: formData.procedure
        .filter((s) => s && s.trim())
        .map((content, i) => ({ step: i + 1, content })),
      problems: formData.problems.filter((p) => p.trim()),
      relatedMaterials: formData.relatedMaterials,
    };

    if (isEditing.value && editingPartner.value?._id) {
      await api.partners.update(editingPartner.value._id, payload);
      message.success("服务更新成功");
    } else {
      await api.partners.create(payload);
      message.success("服务创建成功");
    }
    modalVisible.value = false;
    await fetchList();
  } catch (e) {
    message.error(isEditing.value ? "更新服务失败" : "创建服务失败");
  } finally {
    saveLoading.value = false;
  }
}

// ===== Material Click =====
function handleMaterialClick(name) {
  message.info(`跳转到物料: ${name}`);
}

// ===== Lifecycle =====
onMounted(() => {
  fetchList();
});
</script>

<style scoped>
.partners-page {
  max-width: 1600px;
  margin: 0 auto;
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
  flex-wrap: wrap;
}

.partner-card {
  border-radius: 8px;
  transition: all 0.2s;
}

.partner-header {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  user-select: none;
}

.partner-icon {
  width: 42px;
  height: 42px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.partner-info {
  flex: 1;
  min-width: 0;
}

.partner-name {
  font-size: 14px;
  font-weight: 600;
  color: #262626;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.partner-count {
  font-size: 12px;
  color: #8c8c8c;
  margin-top: 2px;
}

.expand-icon {
  font-size: 12px;
  color: #bfbfbf;
  transition: transform 0.2s;
}

.partner-body {
  margin-top: 4px;
}

.section {
  margin-bottom: 12px;
}

.section-title {
  font-size: 12px;
  font-weight: 600;
  color: #8c8c8c;
  margin-bottom: 6px;
}

.section-content {
  font-size: 13px;
  color: #595959;
  line-height: 1.6;
}

.procedure-step {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 4px;
}

.step-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #f0f0f0;
  font-size: 11px;
  font-weight: 600;
  color: #595959;
  flex-shrink: 0;
}

.step-text {
  font-size: 13px;
  color: #595959;
  line-height: 20px;
}

.problem-item {
  font-size: 12px;
  color: #595959;
  margin-bottom: 2px;
  line-height: 1.6;
}

.dynamic-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
</style>
