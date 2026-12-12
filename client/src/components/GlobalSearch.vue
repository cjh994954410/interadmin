<template>
  <!-- <div class="global-search" ref="rootRef">
    <div
      class="search-capsule"
      :class="{ focused: isFocused }"
      @click="focusInput"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        class="search-icon"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.35-4.35" />
      </svg>
      <input
        ref="inputRef"
        v-model="query"
        type="text"
        class="search-input"
        placeholder="搜索客户、需求、运维..."
        @focus="isFocused = true"
        @blur="onBlur"
        @keydown="onKeydown"
      />
      <kbd class="search-kbd">{{ isMac ? "⌘K" : "Ctrl+K" }}</kbd>
    </div>

    <Transition name="search-drop">
      <div v-if="isFocused && query.length >= 1" class="search-dropdown">
        <div v-if="loading" class="drop-status">搜索中...</div>
        <div v-else-if="results.length === 0" class="drop-status">
          无匹配结果
        </div>
        <template v-else>
          <div v-for="group in results" :key="group.module" class="drop-group">
            <div
              class="drop-group-header"
              @mousedown.prevent="$router.push(group.route)"
            >
              <span class="group-icon">{{ group.icon }}</span>
              <span class="group-label">{{ group.label }}</span>
              <span class="group-count">{{ group.items.length }}</span>
            </div>
            <div
              v-for="(item, idx) in group.items"
              :key="item._id"
              class="drop-item"
              :class="{
                highlighted: highlightIdx === getGlobalIdx(group, idx),
              }"
              @mousedown.prevent="goItem(item)"
            >
              <span class="item-title">{{ item.title }}</span>
              <span class="item-sub" v-if="item.subtitle">{{
                item.subtitle
              }}</span>
            </div>
          </div>
        </template>
      </div>
    </Transition>
  </div> -->
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { search } from "@/api";

const router = useRouter();
const query = ref("");
const results = ref([]);
const loading = ref(false);
const isFocused = ref(false);
const highlightIdx = ref(0);
const inputRef = ref(null);
const rootRef = ref(null);
const isMac = /Mac/.test(navigator.platform);

let debounceTimer = null;
let allItems = [];

function getGlobalIdx(group, idx) {
  let count = 0;
  for (const g of results.value) {
    if (g.module === group.module) return count + idx;
    count += g.items.length;
  }
  return idx;
}

watch(query, (v) => {
  clearTimeout(debounceTimer);
  if (!v || v.length < 1) {
    results.value = [];
    return;
  }
  debounceTimer = setTimeout(async () => {
    loading.value = true;
    try {
      const res = await search.query(v);
      results.value = res.data?.results || res.data?.data?.results || [];
      allItems = results.value.flatMap((g) => g.items);
      highlightIdx.value = 0;
    } catch (_) {
      results.value = [];
    } finally {
      loading.value = false;
    }
  }, 300);
});

function onBlur() {
  setTimeout(() => {
    isFocused.value = false;
  }, 200);
}

function onKeydown(e) {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    highlightIdx.value = Math.min(highlightIdx.value + 1, allItems.length - 1);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    highlightIdx.value = Math.max(highlightIdx.value - 1, 0);
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (allItems[highlightIdx.value]) goItem(allItems[highlightIdx.value]);
  } else if (e.key === "Escape") {
    inputRef.value?.blur();
  }
}

function goItem(item) {
  query.value = "";
  isFocused.value = false;
  results.value = [];
  if (item._id) {
    router.push(item.route);
  }
}

function focusInput() {
  inputRef.value?.focus();
}

function onGlobalKeydown(e) {
  if ((e.metaKey || e.ctrlKey) && e.key === "k") {
    e.preventDefault();
    inputRef.value?.focus();
    inputRef.value?.select();
  }
}

onMounted(() => document.addEventListener("keydown", onGlobalKeydown));
onUnmounted(() => document.removeEventListener("keydown", onGlobalKeydown));
</script>

<style scoped>
.global-search {
  position: relative;
  width: 360px;
  max-width: 100%;
}
.search-capsule {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 20px;
  background: var(--color-bg-alt, #f1f5f9);
  border: 1px solid transparent;
  transition: all 0.2s;
}
.search-capsule.focused {
  background: #fff;
  border-color: var(--color-brand, #2563eb);
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
}
.search-icon {
  color: var(--color-text-muted, #94a3b8);
  flex-shrink: 0;
}
.search-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--color-text, #0f172a);
}
.search-input::placeholder {
  color: var(--color-text-muted, #94a3b8);
}
.search-kbd {
  font-size: 10px;
  color: var(--color-text-muted);
  background: #e5e7eb;
  border-radius: 4px;
  padding: 1px 5px;
  font-family: inherit;
  white-space: nowrap;
  flex-shrink: 0;
}

.search-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
  max-height: 420px;
  overflow-y: auto;
  z-index: 1050;
  padding: 6px;
}
.drop-status {
  text-align: center;
  color: var(--color-text-muted);
  padding: 24px;
  font-size: 13px;
}

.drop-group {
  margin-bottom: 2px;
}
.drop-group-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-muted);
  cursor: pointer;
  border-radius: 6px;
}
.drop-group-header:hover {
  background: var(--color-bg-alt);
}
.group-icon {
  font-size: 14px;
}
.group-label {
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.group-count {
  margin-left: auto;
  background: var(--color-bg-alt);
  border-radius: 8px;
  padding: 0 6px;
  font-size: 10px;
}

.drop-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px 8px 28px;
  cursor: pointer;
  border-radius: 6px;
  transition: background 0.1s;
}
.drop-item:hover,
.drop-item.highlighted {
  background: var(--color-bg-alt);
}
.item-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text);
}
.item-sub {
  font-size: 11px;
  color: var(--color-text-muted);
  margin-left: auto;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 120px;
}

.search-drop-enter-active,
.search-drop-leave-active {
  transition: all 0.15s ease;
}
.search-drop-enter-from,
.search-drop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
