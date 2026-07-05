<template>
  <a-modal
    :open="open"
    @update:open="$emit('update:open', $event)"
    title="当周统计"
    width="520px"
    :footer="null"
  >
    <div
      v-if="weekStats.total === 0"
      style="text-align: center; padding: 24px; color: var(--color-text-muted)"
    >
      本周暂无日程
    </div>
    <template v-else>
      <div style="text-align: center; margin-bottom: 20px">
        <span
          style="font-size: 36px; font-weight: 800; color: var(--color-brand)"
          >{{ weekStats.total }}</span
        >
        <span
          style="
            font-size: 14px;
            color: var(--color-text-muted);
            margin-left: 6px;
          "
          >条日程</span
        >
      </div>
      <div style="margin-bottom: 20px">
        <div
          style="
            font-size: 13px;
            font-weight: 600;
            color: var(--color-text);
            margin-bottom: 10px;
          "
        >
          按类型
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap">
          <span
            v-for="t in weekStats.byType"
            :key="t.type"
            style="
              font-size: 12px;
              padding: 4px 12px;
              border-radius: 4px;
              font-weight: 600;
            "
            :style="{
              color: t.color,
              background: t.color + '18',
              border: '1px solid ' + t.color + '33',
            }"
          >
            {{ t.type }} {{ t.count }}
          </span>
        </div>
      </div>
      <div>
        <div
          style="
            font-size: 13px;
            font-weight: 600;
            color: var(--color-text);
            margin-bottom: 10px;
          "
        >
          按人员
        </div>
        <div
          v-for="p in weekStats.byPerson"
          :key="p.person"
          style="
            display: flex;
            align-items: baseline;
            gap: 10px;
            padding: 8px 0;
            border-bottom: 1px solid var(--color-border-light);
            font-size: 13px;
          "
        >
          <span
            style="font-weight: 600; color: var(--color-text); min-width: 60px"
            >{{ p.person }}</span
          >
          <span
            style="font-weight: 700; color: var(--color-brand); min-width: 30px"
            >{{ p.total }}条</span
          >
          <span style="display: flex; gap: 6px; flex-wrap: wrap">
            <span
              v-for="tt in p.types"
              :key="tt.type"
              style="font-size: 11px"
              :style="{ color: tt.color }"
              >{{ tt.type }} {{ tt.count }}</span
            >
          </span>
        </div>
      </div>
    </template>
  </a-modal>
</template>

<script setup>
defineProps({
  open: { type: Boolean, default: false },
  weekStats: {
    type: Object,
    default: () => ({ total: 0, byType: [], byPerson: [] }),
  },
});
defineEmits(["update:open"]);
</script>
