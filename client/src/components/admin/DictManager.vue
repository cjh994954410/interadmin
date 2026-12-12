<template>
  <div>
    <a-spin :spinning="dictLoading">
      <a-card
        v-for="section in sections"
        :key="section.key"
        :title="section.label"
        size="small"
        style="margin-bottom: 16px"
      >
        <a-space wrap>
          <span
            v-for="(tag, idx) in dictData[section.key]"
            :key="idx"
            :style="section.tagStyle"
          >
            {{ tag }}
            <a-button
              type="link"
              size="small"
              danger
              style="padding: 0; font-size: 14px; line-height: 1"
              @click="removeDictTag(section.key, idx)"
              >×</a-button
            >
          </span>
        </a-space>
        <div style="margin-top: 8px">
          <a-button size="small" @click="addDictTag(section.key)"
            >+ 添加</a-button
          >
          <a-button
            v-if="section.batchable"
            size="small"
            @click="openBatchAdd(section.key)"
            >批量添加</a-button
          >
        </div>
      </a-card>
      <div style="margin-top: 16px">
        <a-button type="primary" @click="saveDict" :loading="dictSaving"
          >保存修改</a-button
        >
      </div>
    </a-spin>
    <a-modal
      v-model:open="batchVisible"
      title="批量添加"
      @ok="confirmBatchAdd"
      width="500px"
    >
      <a-textarea
        v-model:value="batchText"
        :rows="15"
        placeholder="每行一个，粘贴后保存"
      />
    </a-modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { message } from "ant-design-vue";
import { useDictStore } from "@/stores/useDict";
import api from "@/api";

const dictStore = useDictStore();

const TAG_STYLES = {
  banks:
    "margin:2px;display:inline-flex;align-items:center;gap:4px;background:#e6f7ff;border:1px solid #91d5ff;border-radius:4px;padding:2px 8px;font-size:12px",
  branches:
    "margin:2px;display:inline-flex;align-items:center;gap:4px;background:#e6fffb;border:1px solid #87e8de;border-radius:4px;padding:2px 8px;font-size:12px",
  systems:
    "margin:2px;display:inline-flex;align-items:center;gap:4px;background:#f0f5ff;border:1px solid #adc6ff;border-radius:4px;padding:2px 8px;font-size:12px",
  products:
    "margin:2px;display:inline-flex;align-items:center;gap:4px;background:#f9f0ff;border:1px solid #d3adf7;border-radius:4px;padding:2px 8px;font-size:12px",
  erpVendors:
    "margin:2px;display:inline-flex;align-items:center;gap:4px;background:#fff7e6;border:1px solid #ffd591;border-radius:4px;padding:2px 8px;font-size:12px",
  apiFunctions:
    "margin:2px;display:inline-flex;align-items:center;gap:4px;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:4px;padding:2px 8px;font-size:12px",
  knowledgeCategories:
    "margin:2px;display:inline-flex;align-items:center;gap:4px;background:#fff1f0;border:1px solid #ffa39e;border-radius:4px;padding:2px 8px;font-size:12px",
};

const sections = [
  {
    key: "banks",
    label: "合作伙伴列表",
    batchable: false,
    tagStyle: TAG_STYLES.banks,
  },
  {
    key: "branches",
    label: "所属部门",
    batchable: true,
    tagStyle: TAG_STYLES.branches,
  },
  {
    key: "systems",
    label: "系统名称",
    batchable: false,
    tagStyle: TAG_STYLES.systems,
  },
  {
    key: "products",
    label: "产品类型",
    batchable: false,
    tagStyle: TAG_STYLES.products,
  },
  {
    key: "erpVendors",
    label: "ERP厂商",
    batchable: false,
    tagStyle: TAG_STYLES.erpVendors,
  },
  {
    key: "apiFunctions",
    label: "API功能",
    batchable: false,
    tagStyle: TAG_STYLES.apiFunctions,
  },
  {
    key: "knowledgeCategories",
    label: "业务知识库分类（新增章节时的下拉选项）",
    batchable: false,
    tagStyle: TAG_STYLES.knowledgeCategories,
  },
];

const dictData = ref({
  banks: [],
  branches: [],
  systems: [],
  products: [],
  erpVendors: [],
  apiFunctions: [],
  knowledgeCategories: [],
});
const dictLoading = ref(false);
const dictSaving = ref(false);

const batchGroup = ref("");
const batchText = ref("");
const batchVisible = ref(false);

async function fetchDict() {
  dictLoading.value = true;
  try {
    const res = await api.dict.get();
    const data = res.data || res;
    if (data) {
      for (const key of Object.keys(dictData.value)) {
        if (data[key]) dictData.value[key] = [...data[key]];
      }
    }
  } catch (_) {
  } finally {
    dictLoading.value = false;
  }
}

function addDictTag(group) {
  const input = prompt("请输入新增内容");
  if (input?.trim()) dictData.value[group].push(input.trim());
}

function openBatchAdd(group) {
  batchGroup.value = group;
  batchText.value = "";
  batchVisible.value = true;
}

function confirmBatchAdd() {
  if (!batchText.value.trim()) {
    message.warning("请粘贴内容");
    return;
  }
  const items = batchText.value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  items.forEach((item) => {
    if (!dictData.value[batchGroup.value].includes(item))
      dictData.value[batchGroup.value].push(item);
  });
  message.success("已添加 " + items.length + " 个");
  batchVisible.value = false;
}

function removeDictTag(group, index) {
  dictData.value[group].splice(index, 1);
}

async function saveDict() {
  dictSaving.value = true;
  try {
    await api.dict.update({
      banks: dictData.value.banks,
      branches: dictData.value.branches,
      systems: dictData.value.systems,
      products: dictData.value.products,
      erpVendors: dictData.value.erpVendors,
      apiFunctions: dictData.value.apiFunctions,
      knowledgeCategories: dictData.value.knowledgeCategories,
    });
    await dictStore.refreshDict();
    message.success("数据字典保存成功");
  } catch (_) {
    message.error("保存数据字典失败");
  } finally {
    dictSaving.value = false;
  }
}

defineExpose({ dictData, fetchDict });
onMounted(fetchDict);
</script>
