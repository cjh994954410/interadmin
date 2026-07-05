<template>
  <div>
    <a-timeline>
      <a-timeline-item
        v-for="(u, i) in updateLogs"
        :key="i"
        :color="i === 0 ? 'blue' : 'gray'"
      >
        <template #dot>
          <span
            v-if="i === 0"
            style="
              display: inline-block;
              width: 8px;
              height: 8px;
              border-radius: 50%;
              background: #2563eb;
              box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
            "
          />
        </template>
        <div style="font-weight: 600; margin-bottom: 4px">{{ u.date }}</div>
        <div>{{ u.content }}</div>
      </a-timeline-item>
    </a-timeline>
    <a-empty
      v-if="updateLogs.length === 0"
      description="暂无更新记录"
      style="margin-top: 40px"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import api from "@/api";

const updateLogs = ref([]);

async function fetchUpdateLogs() {
  try {
    const res = await api.configApi.getUpdates();
    updateLogs.value = res.data || res || [];
  } catch (_) {}
}

onMounted(fetchUpdateLogs);
</script>
