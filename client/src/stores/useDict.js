import { defineStore } from "pinia";
import { ref } from "vue";
import api from "../api";

export const useDictStore = defineStore("dict", () => {
  const branches = ref([]);
  const systems = ref([]);
  const products = ref([]);
  const partners = ref([]);
  const erpVendors = ref([]);
  const apiFunctions = ref([]);
  // 业务知识库分类（系统管理 → 数据字典 维护）
  const knowledgeCategories = ref([]);
  const loaded = ref(false);
  const error = ref("");

  async function fetchDict() {
    if (loaded.value) return;
    return _loadDict();
  }

  async function refreshDict() {
    return _loadDict();
  }

  async function _loadDict() {
    try {
      const res = await api.dict.get();
      const data = res.data || res;
      branches.value = data.branches || [];
      systems.value = data.systems || [];
      products.value = data.products || [];
      partners.value = data.partners || [];
      erpVendors.value = data.erpVendors || [];
      apiFunctions.value = data.apiFunctions || [];
      knowledgeCategories.value = data.knowledgeCategories || [];
      loaded.value = true;
    } catch (e) {
      error.value = "数据字典加载失败，将使用默认值";
    }
  }

  return {
    branches,
    systems,
    products,
    partners,
    erpVendors,
    apiFunctions,
    knowledgeCategories,
    loaded,
    error,
    fetchDict,
    refreshDict,
  };
});
