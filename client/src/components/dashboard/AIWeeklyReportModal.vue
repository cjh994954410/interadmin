<template>
  <a-modal
    :open="open"
    @update:open="$emit('update:open', $event)"
    title="AI汇总报告"
    width="760px"
    :footer="null"
  >
    <div v-if="loading" style="text-align: center; padding: 40px">
      <a-spin size="large" />
      <div style="margin-top: 16px; color: var(--color-text-muted)">
        正在汇总本周数据，AI生成报告中，请耐心等待（最长5分钟）...
      </div>
    </div>
    <div v-else-if="error" style="color: #ef4444; padding: 16px">
      {{ error }}
    </div>
    <div v-else-if="html" class="weekly-report-preview" v-html="html"></div>
    <div
      v-else
      style="text-align: center; color: var(--color-text-muted); padding: 24px"
    >
      暂无报告数据
    </div>
    <div
      v-if="!loading"
      style="
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 16px;
      "
    >
      <a-button v-if="html" type="primary" @click="downloadWeeklyReport"
        >下载 Word</a-button
      >
      <a-button @click="$emit('update:open', false)">关闭</a-button>
    </div>
  </a-modal>
</template>

<script setup>
import { ref, watch } from "vue";
import { reportApi } from "@/api";

const props = defineProps({
  open: { type: Boolean, default: false },
  monday: { type: Date, default: () => new Date() },
});
const emit = defineEmits(["update:open"]);

const loading = ref(false);
const html = ref("");
const error = ref("");

watch(
  () => props.open,
  (v) => {
    if (v) generate();
  },
);

function getWeekRange() {
  const startDate = props.monday.toISOString().slice(0, 10);
  const end = new Date(props.monday);
  end.setDate(end.getDate() + 4);
  return { startDate, endDate: end.toISOString().slice(0, 10) };
}

async function generate() {
  loading.value = true;
  html.value = "";
  error.value = "";
  try {
    const { startDate, endDate } = getWeekRange();
    const res = await reportApi.generateWeekly({ startDate, endDate });
    html.value = res.data.html || "";
  } catch (e) {
    error.value = e.response?.data?.message || "AI报告生成失败，请稍后重试";
  } finally {
    loading.value = false;
  }
}

function downloadWeeklyReport() {
  reportApi.downloadWeekly().then((res) => {
    const blob = new Blob([res.data], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "InterAdmin_Weekly_Report_" + getWeekRange().startDate + ".doc";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
}
</script>

<style scoped>
.weekly-report-preview {
  max-height: 60vh;
  overflow-y: auto;
  padding: 16px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}
.weekly-report-preview :deep(h2) {
  font-size: 16px;
  color: #1a3d7c;
  margin-top: 16px;
  margin-bottom: 8px;
}
.weekly-report-preview :deep(h3) {
  font-size: 14px;
  color: #555;
  margin-top: 12px;
  margin-bottom: 6px;
}
.weekly-report-preview :deep(ul) {
  padding-left: 20px;
  margin: 4px 0;
}
.weekly-report-preview :deep(li) {
  margin: 2px 0;
  font-size: 13px;
  line-height: 1.6;
}
.weekly-report-preview :deep(p) {
  margin: 6px 0;
  font-size: 13px;
  line-height: 1.6;
}
</style>
