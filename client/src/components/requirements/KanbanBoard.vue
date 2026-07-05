<template>
  <div class="kanban-wrap">
    <div class="kanban-col" v-for="col in columns" :key="col.key">
      <div
        class="col-hdr"
        @click="activeCol = activeCol === col.key ? null : col.key"
      >
        <span>{{ col.label }}</span
        ><span class="col-cnt">{{ col.items.length }}</span>
      </div>
      <draggable
        v-model="col.items"
        group="requirements"
        :item-key="'_id'"
        :class="['col-body', { 'show-col': activeCol === col.key }]"
        ghost-class="ghost"
        animation="300"
        @change="(evt) => onDragStatus(evt, col.key)"
      >
        <template #item="{ element: item }">
          <div
            class="req-card"
            @click="$emit('open-detail', item)"
            :class="{
              blocked: item.flags?.includes('blocked'),
              lagging: item.flags?.includes('lagging'),
            }"
          >
            <div class="card-tags">
              <span class="tag-p" :class="'p-' + item.priority">{{
                item.priority
              }}</span>
              <span class="tag-sys">{{ item.system }}</span>
              <span v-if="item.flags?.includes('blocked')" class="tag-b"
                >受阻</span
              >
              <span v-if="item.flags?.includes('lagging')" class="tag-l"
                >滞后</span
              >
            </div>
            <div class="card-title">{{ item.title }}</div>
            <div class="card-info">
              {{ item.customer || "--"
              }}<span v-if="item.dueDate" style="margin-left: 6px">{{
                item.dueDate?.slice(0, 10)
              }}</span>
            </div>
            <div
              class="card-info"
              v-if="item.submitter || item.follower"
              style="
                margin-top: 2px;
                display: flex;
                align-items: center;
                gap: 6px;
                flex-wrap: wrap;
              "
            >
              <span
                v-if="item.submitter"
                style="display: inline-flex; align-items: center; gap: 2px"
                ><SendOutlined style="font-size: 10px" />{{
                  item.submitter
                }}</span
              >
              <span
                v-if="item.follower"
                style="display: inline-flex; align-items: center; gap: 2px"
                ><UserOutlined style="font-size: 10px" />{{
                  item.follower
                }}</span
              >
            </div>
          </div>
        </template>
      </draggable>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { SendOutlined, UserOutlined } from "@ant-design/icons-vue";
import draggable from "vuedraggable";
import api from "@/api";

defineProps({ columns: { type: Array, default: () => [] } });
const emit = defineEmits(["open-detail", "refresh"]);

const activeCol = ref(null);

async function onDragStatus(evt, newStatus) {
  if (evt.added) {
    const item = evt.added.element;
    item.status = newStatus;
    try {
      await api.requirements.update(item._id, { status: newStatus });
    } catch (_) {}
  }
}
</script>

<style scoped>
.kanban-wrap {
  display: flex;
  gap: 12px;
  height: calc(100vh - 150px);
}
.kanban-col {
  flex: 1;
  min-width: 220px;
  background: #f5f6fa;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.col-hdr {
  padding: 12px 14px;
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  background: var(--color-bg-alt);
  border-radius: var(--radius) var(--radius) 0 0;
  border-bottom: 1px solid var(--color-border);
}
.col-cnt {
  font-size: 11px;
  color: #6b7280;
  background: #e5e7eb;
  padding: 1px 8px;
  border-radius: 10px;
}
.col-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
}
.col-body::-webkit-scrollbar {
  width: 4px;
}
.col-body::-webkit-scrollbar-thumb {
  background: #94a3b8;
  border-radius: 2px;
}
.empty-col {
  text-align: center;
  color: #64748b;
  font-size: 12px;
  padding: 40px 0;
}
.req-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.req-card:hover {
  border-color: #1a3d7c;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.req-card.blocked {
  border-color: #fecaca;
  background: #fffbfb;
}
.req-card.lagging {
  border-color: #fed7aa;
}
.card-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.tag-p {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 3px;
}
.p-P0 {
  background: #fef2f2;
  color: #dc2626;
}
.p-P1 {
  background: #fff7ed;
  color: #ea580c;
}
.p-P2 {
  background: #f5f5f5;
  color: #6b7280;
}
.tag-sys {
  font-size: 10px;
  color: #6b7280;
  background: #f3f4f6;
  padding: 2px 6px;
  border-radius: 3px;
}
.tag-b {
  font-size: 10px;
  color: #dc2626;
  background: #fef2f2;
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 600;
}
.tag-l {
  font-size: 10px;
  color: #d97706;
  background: #fffbeb;
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 600;
}
.card-title {
  font-size: 13px;
  font-weight: 550;
  line-height: 1.4;
  margin-bottom: 6px;
}
.card-info {
  font-size: 11px;
  color: #6b7280;
}
.ghost {
  opacity: 0.4;
  background: #cbd5e1;
}
.flip-list-move {
  transition: transform 0.3s ease;
}
</style>
