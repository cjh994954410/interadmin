<template>
  <div class="manual-page">
    <!-- Left TOC -->
    <aside class="manual-toc">
      <div class="toc-header">
        <span>业务知识库</span>
        <a-button
          v-if="showAdmin"
          size="small"
          type="dashed"
          @click="openCreate"
          ><plus-outlined /> 新增</a-button
        >
      </div>
      <!-- 产品检索：模糊搜索产品名称，点击结果进入详情 -->
      <div class="toc-search">
        <a-input
          v-model:value="keyword"
          placeholder="搜索产品名称"
          allow-clear
        >
          <template #prefix><search-outlined /></template>
        </a-input>
      </div>
      <div class="toc-list">
        <!-- 搜索模式：展示命中的产品名称列表 -->
        <template v-if="keyword.trim()">
          <div v-for="s in searchResults" :key="s._id" class="toc-item toc-result" :class="{ active: activeId === s._id }" @click="selectFromSearch(s)">
            <span class="toc-result-title">{{ s.title }}</span>
            <span class="toc-result-cat">{{ s.category }}</span>
          </div>
          <div v-if="!searchResults.length" class="toc-search-empty">
            未找到匹配的产品
          </div>
        </template>
        <!-- 浏览模式：按分类折叠展示 -->
        <template v-else>
          <template v-for="(sections, cat) in grouped" :key="cat">
            <div class="toc-cat" @click="toggleCat(cat)">
              <span class="toc-cat-arrow">{{
                openCats.has(cat) ? "▾" : "▸"
              }}</span>
              {{ cat }}
              <span class="toc-cat-cnt">{{ sections.length }}</span>
            </div>
            <template v-if="openCats.has(cat)">
              <div
                v-for="s in sections"
                :key="s._id"
                class="toc-item"
                :class="{ active: activeId === s._id }"
                @click="selectSection(s)"
              >
                {{ s.title }}
              </div>
            </template>
          </template>
        </template>
      </div>
      <div
        v-if="!keyword.trim() && !Object.keys(grouped).length"
        class="toc-empty"
      >
        暂无内容
      </div>
    </aside>

    <!-- Right Content -->
    <main class="manual-body">
      <template v-if="activeSection">
        <div class="manual-toolbar">
          <span class="manual-title">{{ activeSection.title }}</span>
          <span v-if="showAdmin" class="manual-actions">
            <a-button size="small" @click="openEdit(activeSection)"
              >编辑</a-button
            >
            <a-popconfirm
              title="确认删除？"
              @confirm="deleteSection(activeSection._id)"
            >
              <a-button size="small" danger>删除</a-button>
            </a-popconfirm>
          </span>
        </div>
        <div class="manual-content" v-html="renderedContent" />
      </template>
      <div v-else class="manual-placeholder">请从左侧目录选择一个章节</div>
    </main>
  </div>

  <!-- Edit/Create Modal -->
  <a-modal
    v-model:open="editVisible"
    :title="editingId ? '编辑章节' : '新增章节'"
    width="800px"
    @ok="handleSave"
    :confirmLoading="saving"
  >
    <a-form layout="vertical">
      <a-row :gutter="12">
        <a-col :span="16"
          ><a-form-item label="标题" required
            ><a-input v-model:value="editForm.title" /></a-form-item
        ></a-col>
        <a-col :span="8"
          ><a-form-item label="分类"
            ><a-select
              v-model:value="editForm.category"
              placeholder="请选择分类"
              :options="categoryOptions"></a-select></a-form-item
        ></a-col>
      </a-row>
      <a-row :gutter="12">
        <a-col :span="12">
          <a-form-item label="内容 (Markdown)">
            <a-textarea
              v-model:value="editForm.content"
              :rows="16"
              style="font-family: monospace; font-size: 13px"
              placeholder="支持 Markdown 语法：## 标题、**粗体**、- 列表、```代码块```、![图片](url)"
            />
            <a-upload
              :show-upload-list="false"
              :before-upload="handleUpload"
              accept="image/*"
              style="margin-top: 6px"
            >
              <a-button size="small">上传图片</a-button>
            </a-upload>
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="预览">
            <div class="edit-preview" v-html="previewContent" />
          </a-form-item>
        </a-col>
      </a-row>
    </a-form>
  </a-modal>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { useAuthStore } from "../stores/useAuth";
import { message } from "ant-design-vue";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons-vue";
import { marked } from "marked";
import DOMPurify from "dompurify";
import api from "../api";
import { searchProducts } from "../utils/kbSearch";
import { compressImage, formatSize } from "../utils/imageCompress";
import { useDictStore } from "../stores/useDict";
import {
  resolveKnowledgeCategories,
  buildCategoryOptions,
  orderCategories,
  DEFAULT_KNOWLEDGE_CATEGORIES,
} from "../utils/knowledgeCategories";

const auth = useAuthStore();
const dictStore = useDictStore();
const showAdmin = computed(() => {
  const p = auth.user?.permissions || {};
  return p.admin === "edit" || p.knowledge === "edit";
});

// Configure marked
marked.setOptions({ breaks: true, gfm: true });

const grouped = ref({});
const flatSections = ref([]);
const activeId = ref(null);
const activeSection = ref(null);
const openCats = ref(new Set());

// 产品检索
const keyword = ref("");
const searchResults = computed(() =>
  searchProducts(grouped.value, keyword.value),
);
// 点击搜索结果：打开该产品详情，并退出搜索态回到目录
function selectFromSearch(section) {
  selectSection(section);
  keyword.value = "";
}

const editVisible = ref(false);
const editingId = ref(null);
const saving = ref(false);
const editForm = reactive({
  title: "",
  content: "",
  category: "",
});

// 分类选项来自「系统管理 → 数据字典」中的 knowledgeCategories
const knowledgeCategoryList = computed(() =>
  resolveKnowledgeCategories(dictStore.knowledgeCategories),
);
const categoryOptions = computed(() =>
  buildCategoryOptions(knowledgeCategoryList.value, editForm.category),
);
const defaultCategory = () =>
  knowledgeCategoryList.value[0] || DEFAULT_KNOWLEDGE_CATEGORIES[0];

const renderedContent = computed(() => {
  if (!activeSection.value?.content)
    return '<p style="color:#94a3b8">暂无内容</p>';
  return DOMPurify.sanitize(marked(activeSection.value.content));
});

const previewContent = computed(() => {
  if (!editForm.content) return '<p style="color:#94a3b8">预览区域</p>';
  // 预览同样必须消毒，否则编辑者可注入脚本攻击打开编辑框的管理员
  return DOMPurify.sanitize(marked(editForm.content));
});

async function fetchManual() {
  try {
    const res = await api.manual.list("knowledge");
    const rawGrouped = res.data?.grouped || res.grouped || {};
    // 按字典顺序展示分类（对公 → 个贷 → 营运 → 普惠）
    const ordered = {};
    orderCategories(Object.keys(rawGrouped), knowledgeCategoryList.value).forEach(
      (cat) => {
        ordered[cat] = rawGrouped[cat];
      },
    );
    grouped.value = ordered;
    flatSections.value = res.data?.sections || res.sections || [];
    const cats = Object.keys(grouped.value);
    if (cats.length && openCats.value.size === 0) {
      openCats.value = new Set([cats[0]]);
    }
  } catch (e) {
    /* ignore */
  }
}

function toggleCat(cat) {
  const next = new Set(openCats.value);
  if (next.has(cat)) next.delete(cat);
  else next.add(cat);
  openCats.value = next;
}

function selectSection(s) {
  activeId.value = s._id;
  activeSection.value = s;
  // Scroll content to top
  const body = document.querySelector(".manual-body");
  if (body) body.scrollTop = 0;
}

function openCreate() {
  editingId.value = null;
  Object.assign(editForm, { title: "", content: "", category: defaultCategory() });
  editVisible.value = true;
}

function openEdit(s) {
  editingId.value = s._id;
  editForm.title = s.title;
  editForm.content = s.content || "";
  editForm.category = s.category || defaultCategory();
  editVisible.value = true;
}

async function handleSave() {
  if (!editForm.title.trim()) {
    message.warning("请输入标题");
    return;
  }
  saving.value = true;
  try {
    const payload = {
      title: editForm.title,
      content: editForm.content,
      category: editForm.category,
      type: "knowledge",
    };
    if (editingId.value) {
      await api.manual.update(editingId.value, payload);
      message.success("已保存");
    } else {
      await api.manual.create(payload);
      message.success("已创建");
    }
    editVisible.value = false;
    await fetchManual();
    // Refresh active section if editing
    if (editingId.value && activeId.value === editingId.value) {
      const updated = flatSections.value.find((s) => s._id === editingId.value);
      if (updated) activeSection.value = updated;
    }
  } catch (e) {
    message.error("保存失败");
  } finally {
    saving.value = false;
  }
}

async function deleteSection(id) {
  try {
    await api.manual.delete(id);
    message.success("已删除");
    if (activeId.value === id) {
      activeId.value = null;
      activeSection.value = null;
    }
    await fetchManual();
  } catch (e) {
    message.error("删除失败");
  }
}

async function handleUpload(file) {
  try {
    // 超过大小上限的图片先在浏览器端压缩，避免后端返回 File too large
    const { file: upload, compressed, originalSize, size } =
      await compressImage(file);
    const res = await api.manual.upload(upload);
    const url = res.data?.url || res.url;
    editForm.content += `\n![${upload.name}](${url})`;
    message.success(
      compressed
        ? `图片已压缩并上传（${formatSize(originalSize)} → ${formatSize(size)}）`
        : "图片已上传",
    );
  } catch (e) {
    // 显示后端返回的具体原因（如仅支持 png/jpeg/gif/webp、权限不足、文件过大）
    message.error(e?.response?.data?.message || "上传失败");
  }
  return false;
}

onMounted(async () => {
  // 分类选项由数据字典维护
  await dictStore.fetchDict();
  if (!editForm.category) editForm.category = defaultCategory();
  fetchManual();
});
</script>

<style scoped>
.manual-page {
  display: flex;
  gap: 0;
  margin: -24px;
  height: calc(100vh - 54px);
}

/* ── TOC Sidebar ── */
.manual-toc {
  width: 220px;
  min-width: 220px;
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
.toc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-4);
  border-bottom: 1px solid var(--color-border);
  font-size: var(--text-sm);
  font-weight: var(--weight-bold);
  color: var(--color-text);
}
.toc-list {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-2) 0;
}
/* 产品检索框 */
.toc-search {
  padding: var(--space-3) var(--space-3) var(--space-2);
  border-bottom: 1px solid var(--color-border);
}
/* 搜索结果列表 */
.toc-result {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: var(--space-4);
}
.toc-result-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.toc-result-cat {
  flex-shrink: 0;
  font-size: 10px;
  color: var(--color-text-muted);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0 6px;
  line-height: 16px;
}
.toc-search-empty {
  padding: 24px var(--space-4);
  text-align: center;
  font-size: 12px;
  color: var(--color-text-muted);
}
.toc-cat {
  padding: 8px var(--space-4);
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  display: flex;
  align-items: center;
  gap: 4px;
  user-select: none;
}
.toc-cat:hover {
  background: var(--color-bg-alt);
}
.toc-cat-arrow {
  font-size: 10px;
  width: 12px;
  color: var(--color-text-muted);
}
.toc-cat-cnt {
  font-size: 10px;
  color: var(--color-text-muted);
  margin-left: auto;
}
.toc-item {
  padding: 6px var(--space-4) 6px 28px;
  cursor: pointer;
  font-size: 13px;
  color: var(--color-text-secondary);
  border-left: 2px solid transparent;
  transition: all 0.15s;
}
.toc-item:hover {
  background: var(--color-bg-alt);
  color: var(--color-text);
}
.toc-item.active {
  color: var(--color-brand);
  font-weight: 600;
  background: var(--color-brand-dim);
  border-left-color: var(--color-brand);
}
.toc-empty {
  padding: 24px;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-muted);
}

/* ── Body ── */
.manual-body {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-6);
  background: var(--color-bg);
}
.manual-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-4);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-border);
}
.manual-title {
  font-size: var(--text-lg);
  font-weight: var(--weight-bold);
  color: var(--color-text);
}
.manual-actions {
  display: flex;
  gap: 6px;
}
.manual-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  font-size: 14px;
  color: var(--color-text-muted);
}
.manual-content {
  max-width: 800px;
  line-height: 1.8;
  font-size: 14px;
  color: var(--color-text);
}
.manual-content :deep(h1) {
  font-size: 22px;
  font-weight: 700;
  margin: 24px 0 12px;
}
.manual-content :deep(h2) {
  font-size: 18px;
  font-weight: 600;
  margin: 20px 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--color-border);
}
.manual-content :deep(h3) {
  font-size: 15px;
  font-weight: 600;
  margin: 16px 0 8px;
}
.manual-content :deep(p) {
  margin: 8px 0;
}
.manual-content :deep(ul),
.manual-content :deep(ol) {
  padding-left: 24px;
  margin: 8px 0;
}
.manual-content :deep(li) {
  margin: 4px 0;
}
.manual-content :deep(code) {
  background: #f1f5f9;
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 13px;
}
.manual-content :deep(pre) {
  background: #1e293b;
  color: #e2e8f0;
  padding: 16px;
  border-radius: var(--radius);
  overflow-x: auto;
  margin: 12px 0;
}
.manual-content :deep(pre code) {
  background: none;
  padding: 0;
  color: inherit;
}
.manual-content :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
}
.manual-content :deep(th),
.manual-content :deep(td) {
  border: 1px solid var(--color-border);
  padding: 8px 12px;
  text-align: left;
  font-size: 13px;
}
.manual-content :deep(th) {
  background: var(--color-bg-alt);
  font-weight: 600;
}
.manual-content :deep(img) {
  max-width: 100%;
  border-radius: var(--radius);
  margin: 8px 0;
}
.manual-content :deep(blockquote) {
  border-left: 3px solid var(--color-brand);
  padding-left: 12px;
  color: var(--color-text-secondary);
  margin: 12px 0;
}

.edit-preview {
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 12px;
  min-height: 340px;
  max-height: 340px;
  overflow-y: auto;
  font-size: 13px;
  line-height: 1.6;
}
.edit-preview :deep(h2) {
  font-size: 15px;
  margin: 8px 0;
}
.edit-preview :deep(p) {
  margin: 4px 0;
}
.edit-preview :deep(pre) {
  background: #1e293b;
  color: #e2e8f0;
  padding: 8px;
  border-radius: 4px;
  font-size: 12px;
}
.edit-preview :deep(img) {
  max-width: 100%;
}
.edit-preview :deep(code) {
  background: #f1f5f9;
  padding: 1px 4px;
  border-radius: 2px;
  font-size: 12px;
}

@media (max-width: 768px) {
  .manual-page {
    flex-direction: column;
  }
  .manual-toc {
    width: 100%;
    min-width: unset;
    max-height: 40vh;
    border-right: none;
    border-bottom: 1px solid var(--color-border);
  }
  .manual-body {
    padding: var(--space-4);
  }
}
</style>
