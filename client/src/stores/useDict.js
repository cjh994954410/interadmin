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
    loaded,
    error,
    fetchDict,
    refreshDict,
  };
});
