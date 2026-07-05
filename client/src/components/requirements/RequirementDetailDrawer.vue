<template>
  <a-drawer
    :open="visible"
    :title="item._id ? '编辑需求' : '需求详情'"
    width="860px"
    @close="$emit('close')"
  >
    <div v-if="item._id" class="drawer-scroll" @paste="handlePaste">
      <div class="drawer-cols">
        <div class="drawer-left">
          <a-form layout="vertical">
            <a-form-item label="需求名称"
              ><a-input v-model:value="item.title"
            /></a-form-item>
            <a-row :gutter="12">
              <a-col :span="12"
                ><a-form-item label="所属系统"
                  ><a-select v-model:value="item.system"
                    ><a-select-option value="InterAdmin">InterAdmin</a-select-option
                    ><a-select-option value="Payment System"
                      >Payment System</a-select-option
                    ><a-select-option value="ERM Platform"
                      >ERM Platform</a-select-option
                    ></a-select
                  ></a-form-item
                ></a-col
              >
              <a-col :span="12"
                ><a-form-item label="优先级"
                  ><a-select v-model:value="item.priority"
                    ><a-select-option value="P0">P0</a-select-option
                    ><a-select-option value="P1">P1</a-select-option
                    ><a-select-option value="P2">P2</a-select-option></a-select
                  ></a-form-item
                ></a-col
              >
            </a-row>
            <a-form-item label="客户"
              ><a-auto-complete
                v-model:value="item.customer"
                placeholder="输入或选择客户"
                :options="customerOptions"
                allowClear
                style="width: 100%"
                @search="onSearch"
            /></a-form-item>
            <a-row :gutter="12">
              <a-col :span="12"
                ><a-form-item label="状态"
                  ><a-select
                    v-model:value="item.status"
                    @change="saveField('status', item.status)"
                    ><a-select-option value="draft">撰写</a-select-option
                    ><a-select-option value="submitted">已提交</a-select-option
                    ><a-select-option value="following">跟进中</a-select-option
                    ><a-select-option value="testing">测试中</a-select-option
                    ><a-select-option value="released"
                      >已发布</a-select-option
                    ></a-select
                  ></a-form-item
                ></a-col
              >
              <a-col :span="12"
                ><a-form-item label="提交人"
                  ><a-auto-complete
                    v-model:value="item.submitter"
                    placeholder="选择或输入"
                    :options="personOptions"
                    style="width: 100%" /></a-form-item
              ></a-col>
            </a-row>
            <a-row :gutter="12">
              <a-col :span="12"
                ><a-form-item label="跟进人"
                  ><a-auto-complete
                    v-model:value="item.follower"
                    placeholder="选择或输入"
                    :options="personOptions"
                    style="width: 100%" /></a-form-item
              ></a-col>
              <a-col :span="12"
                ><a-form-item label="提交日期"
                  ><a-date-picker
                    v-model:value="item.submitDate"
                    style="width: 100%"
                    @change="
                      saveField('submitDate', item.submitDate)
                    " /></a-form-item
              ></a-col>
            </a-row>
            <a-row :gutter="12">
              <a-col :span="12"
                ><a-form-item label="期望完成"
                  ><a-date-picker
                    v-model:value="item.dueDate"
                    style="width: 100%"
                    @change="saveField('dueDate', item.dueDate)" /></a-form-item
              ></a-col>
              <a-col :span="12"
                ><a-form-item label="标记"
                  ><a-checkbox
                    v-model:checked="blockedFlag"
                    @change="toggleFlag('blocked')"
                    >受阻</a-checkbox
                  ><a-checkbox
                    v-model:checked="laggingFlag"
                    @change="toggleFlag('lagging')"
                    style="margin-left: 8px"
                    >滞后</a-checkbox
                  ></a-form-item
                ></a-col
              >
            </a-row>
          </a-form>
        </div>
        <div class="drawer-right">
          <a-form layout="vertical">
            <a-form-item label="描述"
              ><a-textarea
                v-model:value="item.description"
                :rows="18"
                style="font-size: 13px; line-height: 1.7"
            /></a-form-item>
          </a-form>
          <div
            style="
              padding: 12px;
              background: var(--color-bg-alt);
              border-radius: var(--radius);
            "
          >
            <div
              style="
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 8px;
              "
            >
              <span style="font-weight: 600; font-size: var(--text-sm)"
                >截图和附件 ({{ (item.screenshots || []).length }})</span
              >
              <a-upload
                :multiple="true"
                :show-upload-list="false"
                :before-upload="handleUpload"
                accept="image/*,.pdf,.doc,.docx"
                ><a-button size="small">+ 上传</a-button></a-upload
              >
              <a-button
                v-if="item.screenshots?.length"
                size="small"
                @click="downloadAll"
                >⬇ 下载全部</a-button
              >
            </div>
            <div v-if="item.screenshots?.length" class="thumb-grid">
              <div
                v-for="(url, i) in item.screenshots"
                :key="i"
                class="thumb-wrap"
              >
                <img
                  v-if="isImage(url)"
                  :src="url"
                  class="thumb-img"
                  @click="openLightbox(url)"
                />
                <div v-else class="thumb-file" @click="downloadFile(url)">
                  <span style="font-size: 12px">📄</span><br />{{
                    url.split("/").pop().slice(0, 20)
                  }}
                </div>
                <a-button
                  size="small"
                  class="thumb-dl"
                  @click="downloadFile(url)"
                  >⬇</a-button
                >
                <a-button
                  size="small"
                  danger
                  class="thumb-del"
                  @click="removeScreenshot(i)"
                  >×</a-button
                >
              </div>
            </div>
            <div
              v-else
              style="font-size: var(--text-xs); color: var(--color-text-muted)"
            >
              暂无附件，可直接粘贴截图(Ctrl+V)
            </div>
          </div>
          <div class="ledger-section">
            <div class="info-sect">
              需求台账 ({{ (item.ledgers || []).length }})
            </div>
            <a-timeline style="margin-top: 8px">
              <a-timeline-item
                v-for="(l, i) in (item.ledgers || []).slice(0, ledgerLimit)"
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
                <div style="font-size: 13px; margin: 2px 0" v-if="!l._editing">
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
                  >{{ reqTagLabel(t) }}</a-tag
                >
              </a-timeline-item>
            </a-timeline>
            <a-button
              v-if="(item.ledgers || []).length > ledgerLimit"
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
                  <a-checkbox-group v-model:value="newLedger.tags">
                    <a-checkbox value="analysis">需求分析</a-checkbox
                    ><a-checkbox value="dev">开发</a-checkbox
                    ><a-checkbox value="test">测试</a-checkbox
                    ><a-checkbox value="communication">沟通</a-checkbox
                    ><a-checkbox value="other">其他</a-checkbox>
                  </a-checkbox-group>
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
      v-if="item._id"
      style="display: flex; gap: 8px; justify-content: flex-end"
    >
      <a-popconfirm title="确认删除？" @confirm="doDelete"
        ><a-button danger>删除</a-button></a-popconfirm
      >
      <a-button type="primary" @click="doSave">保存</a-button>
    </div>
  </a-drawer>
  <div v-if="lightboxUrl" class="lightbox" @click="lightboxUrl = null">
    <img :src="lightboxUrl" class="lightbox-img" /><span
      class="lightbox-close"
      @click.stop="lightboxUrl = null"
      >✕</span
    >
  </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { message } from "ant-design-vue";
import dayjs from "dayjs";
import api from "@/api";
import { useAuthStore } from "@/stores/useAuth";

const auth = useAuthStore();

const props = defineProps({
  visible: Boolean,
  item: { type: Object, default: () => ({}) },
  customerOptions: { type: Array, default: () => [] },
  personOptions: { type: Array, default: () => [] },
  customerOptionsAll: { type: Array, default: () => [] },
});
const emit = defineEmits(["close", "saved", "deleted", "refresh"]);

const ledgerLimit = ref(3);
const newLedger = ref({ content: "", tags: [] });
const lightboxUrl = ref(null);

const blockedFlag = computed({
  get: () => props.item.flags?.includes("blocked"),
  set: () => {},
});
const laggingFlag = computed({
  get: () => props.item.flags?.includes("lagging"),
  set: () => {},
});

function onSearch(val) {
  if (!val?.trim()) {
    emit("update:customerOptions", props.customerOptionsAll.slice(0, 50));
    return;
  }
  const lower = val.toLowerCase();
  emit(
    "update:customerOptions",
    props.customerOptionsAll
      .filter((o) => o.value.toLowerCase().includes(lower))
      .slice(0, 20),
  );
}

function reqTagLabel(t) {
  const m = {
    analysis: "需求分析",
    dev: "开发",
    test: "测试",
    communication: "沟通",
    other: "其他",
  };
  return m[t] || t;
}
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
      const blob = item.getAsFile();
      if (!blob) continue;
      await uploadBlob(blob);
      message.success("截图已上传");
      return;
    }
  }
}

async function handleUpload(file) {
  await uploadBlob(file);
  return false;
}

async function uploadBlob(blob) {
  const fd = new FormData();
  fd.append("files", blob);
  const res = await fetch("/api/requirements/" + props.item._id + "/upload", {
    method: "POST",
    credentials: "same-origin",
    body: fd,
  });
  if (res.ok) {
    const data = await res.json();
    if (data.screenshots) props.item.screenshots = data.screenshots;
  }
}

function downloadFile(url) {
  const a = document.createElement("a");
  a.href = url;
  a.download = url.split("/").pop();
  a.click();
}
function downloadAll() {
  (props.item.screenshots || []).forEach((url, i) =>
    setTimeout(() => downloadFile(url), i * 300),
  );
}

async function removeScreenshot(idx) {
  try {
    const res = await fetch(
      "/api/requirements/" + props.item._id + "/screenshot/" + idx,
      { method: "DELETE", credentials: "same-origin" },
    );
    if (res.ok) {
      const data = await res.json();
      if (data.screenshots) props.item.screenshots = data.screenshots;
    }
  } catch (_) {
    message.error("删除失败");
  }
}

function addLedger() {
  if (!newLedger.value.content.trim()) return;
  if (!props.item.ledgers) props.item.ledgers = [];
  props.item.ledgers.push({
    content: newLedger.value.content,
    tags: [...newLedger.value.tags],
    createdAt: new Date().toISOString(),
    createdByName: auth.user?.name,
  });
  newLedger.value.content = "";
  newLedger.value.tags = [];
  doSave();
}

function deleteLedger(idx) {
  props.item.ledgers.splice(idx, 1);
  doSave();
}
function editLedger(idx, field, val) {
  props.item.ledgers[idx][field] = val;
  doSave();
}

async function doSave() {
  try {
    const payload = { ...props.item };
    if (payload.submitDate && dayjs.isDayjs(payload.submitDate))
      payload.submitDate = payload.submitDate.format("YYYY-MM-DD");
    if (payload.dueDate && dayjs.isDayjs(payload.dueDate))
      payload.dueDate = payload.dueDate.format("YYYY-MM-DD");
    delete payload._id;
    delete payload.createdAt;
    delete payload.updatedAt;
    delete payload.__v;
    await api.requirements.update(props.item._id, payload);
    message.success("保存成功");
    emit("saved");
  } catch (e) {
    message.error("保存失败");
  }
}

async function saveField(field, val) {
  try {
    await api.requirements.update(props.item._id, { [field]: val });
    emit("saved");
  } catch (_) {}
}

async function toggleFlag(flag) {
  const flags = props.item.flags || [];
  const idx = flags.indexOf(flag);
  if (idx >= 0) flags.splice(idx, 1);
  else flags.push(flag);
  try {
    await api.requirements.update(props.item._id, { flags });
    emit("saved");
  } catch (_) {}
}

async function doDelete() {
  try {
    await api.requirements.delete(props.item._id);
    emit("deleted");
    message.success("已删除");
  } catch (_) {
    message.error("删除失败");
  }
}
</script>

<style scoped>
.thumb-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.thumb-wrap {
  position: relative;
  width: 80px;
  height: 80px;
}
.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 4px;
  cursor: pointer;
}
.thumb-img:hover {
  opacity: 0.8;
}
.thumb-file {
  width: 100%;
  height: 100%;
  background: #e5e7eb;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  cursor: pointer;
  font-size: 10px;
  text-align: center;
}
.thumb-del {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 20px;
  height: 20px;
  padding: 0;
  font-size: 10px;
  border-radius: 50%;
}
.thumb-dl {
  position: absolute;
  bottom: -6px;
  right: -6px;
  min-width: 20px;
  height: 20px;
  padding: 0;
  font-size: 10px;
}
.ledger-section {
  margin-top: 16px;
}
.lightbox {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.85);
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lightbox-img {
  max-width: 90vw;
  max-height: 90vh;
  object-fit: contain;
}
.lightbox-close {
  position: absolute;
  top: 20px;
  right: 20px;
  color: #fff;
  font-size: 24px;
  cursor: pointer;
}
</style>
