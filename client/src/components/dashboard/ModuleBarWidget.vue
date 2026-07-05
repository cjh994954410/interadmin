<template>
  <a-col :span="6">
    <a-card
      size="small"
      hoverable
      @click="$router.push(link)"
      class="widget-card"
    >
      <div class="module-header">
        <span class="module-dot" :style="{ background: color }" />
        {{ title }}
      </div>
      <svg
        viewBox="0 0 240 155"
        style="width: 100%; height: 155px; font-family: system-ui"
      >
        <line
          x1="20"
          y1="130"
          x2="220"
          y2="130"
          stroke="#f0f0f0"
          stroke-width="1"
        />
        <template v-for="(item, i) in items" :key="i">
          <rect
            :x="28 + i * 50"
            :y="130 - barH(item.value)"
            width="34"
            :height="barH(item.value)"
            :fill="item.color"
            rx="3"
            opacity="0.9"
          />
          <text
            v-if="item.value > 0"
            :x="45 + i * 50"
            :y="126 - barH(item.value)"
            text-anchor="middle"
            font-size="11"
            font-weight="700"
            :fill="item.color"
          >
            {{ item.value }}
          </text>
          <text
            :x="45 + i * 50"
            y="146"
            text-anchor="middle"
            font-size="10"
            fill="#94a3b8"
          >
            {{ item.label }}
          </text>
        </template>
      </svg>
    </a-card>
  </a-col>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  title: { type: String, required: true },
  color: { type: String, default: "#2563eb" },
  link: { type: String, default: "/" },
  items: { type: Array, default: () => [] },
});

const maxVal = computed(() =>
  Math.max(1, ...props.items.map((i) => Number(i.value) || 0)),
);

function barH(value) {
  return Math.max(2, (100 * (Number(value) || 0)) / maxVal.value);
}
</script>
