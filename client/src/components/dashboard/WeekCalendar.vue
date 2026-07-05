<template>
  <a-card size="small" style="margin-bottom: 20px">
    <template #title>
      <div
        style="
          display: flex;
          justify-content: space-between;
          align-items: center;
        "
      >
        <span>本周日程</span>
        <span style="font-size: 12px; font-weight: 400">
          <a style="color: #64748b; cursor: pointer" @click="prevWeek"
            >← 上周</a
          >
          &nbsp;|&nbsp;
          <a style="color: #1a3d7c; cursor: pointer" @click="nextWeek"
            >下周 →</a
          >
          &nbsp;|&nbsp;
          <a
            style="color: var(--color-brand); cursor: pointer; font-weight: 500"
            @click="$emit('open-stats')"
            >当周统计</a
          >
          <template v-if="userPermissions.report !== 'hidden'">
            &nbsp;|&nbsp;
            <a
              style="color: #7c3aed; cursor: pointer; font-weight: 500"
              @click="$emit('generate-report')"
              >AI汇总报告</a
            >
          </template>
        </span>
      </div>
    </template>
    <div class="week-calendar">
      <div class="cal-header">
        <div class="cal-time-label"></div>
        <div
          v-for="day in weekDays"
          :key="day.date"
          class="cal-day-header"
          :class="{ today: day.isToday, weekend: day.isWeekend }"
        >
          <div class="day-name">{{ day.label }}</div>
          <div class="day-date">{{ day.dateStr }}</div>
        </div>
      </div>
      <div class="cal-body">
        <div v-for="period in ['AM', 'PM']" :key="period" class="cal-row">
          <div class="cal-time-label">
            {{ period === "AM" ? "上午" : "下午" }}
          </div>
          <div
            v-for="day in weekDays"
            :key="day.date"
            class="cal-cell"
            :class="{ today: day.isToday, weekend: day.isWeekend }"
            @click="$emit('add-event', day.date, period)"
          >
            <div
              v-for="evt in getEvents(day.date, period)"
              :key="evt._id || evt.id"
              class="event-chip"
              :style="{ background: typeColor(evt.type) }"
              @click.stop="$emit('edit-event', evt)"
            >
              <div class="chip-top">
                <span class="chip-type-tag">{{ evt.type }}</span
                ><span class="chip-label">{{ evt.label }}</span>
              </div>
              <div class="chip-bot">
                <span class="chip-person">{{ formatPerson(evt.person) }}</span
                ><span v-if="evt.customer" class="chip-customer"
                  >· {{ evt.customer }}</span
                >
              </div>
            </div>
            <div
              class="add-hint"
              @click.stop="$emit('add-event', day.date, period)"
            >
              +
            </div>
          </div>
        </div>
        <div class="cal-row cal-summary-row">
          <div class="cal-time-label">合计</div>
          <div
            v-for="day in weekDays"
            :key="'s' + day.date"
            class="cal-summary-cell"
            :class="{ today: day.isToday }"
          >
            <template v-if="dayTypeCounts(day.date).length > 0">
              <span
                v-for="(tc, i) in dayTypeCounts(day.date)"
                :key="tc.type"
                class="sum-type"
              >
                <span v-if="i > 0" class="sum-sep">·</span>
                <span class="sum-tag" :style="{ color: typeColor(tc.type) }">{{
                  tc.type
                }}</span>
                <span class="sum-num">{{ tc.count }}</span>
              </span>
            </template>
            <span v-else class="sum-empty">--</span>
          </div>
        </div>
      </div>
    </div>
  </a-card>
</template>

<script setup>
import { ref, onMounted, computed } from "vue";
import { useAuthStore } from "@/stores/useAuth";
import api from "@/api";

const emit = defineEmits([
  "add-event",
  "edit-event",
  "open-stats",
  "generate-report",
]);
const authStore = useAuthStore();
const userPermissions = computed(() => authStore.user?.permissions || {});

const dayNames = ["周一", "周二", "周三", "周四", "周五"];
let currentMonday = new Date();
currentMonday.setDate(
  currentMonday.getDate() - ((currentMonday.getDay() + 6) % 7),
);

const weekDays = ref(buildWeekDays(currentMonday));
const calendarEvents = ref([]);

function buildWeekDays(monday) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return {
      label: dayNames[i],
      date: d.toISOString().slice(0, 10),
      dateStr: d.getMonth() + 1 + "/" + d.getDate(),
      isToday: d.toISOString().slice(0, 10) === todayStr,
      isWeekend: false,
    };
  });
}

async function fetchCalendar() {
  try {
    const r = await api.calendar.list();
    const body = r.data;
    calendarEvents.value = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body)
        ? body
        : [];
  } catch (_) {
    calendarEvents.value = [];
  }
}

function getEvents(date, period) {
  return calendarEvents.value.filter(
    (e) => e.date === date && e.period === period,
  );
}

function dayTypeCounts(date) {
  const events = calendarEvents.value.filter((e) => e.date === date);
  const map = {};
  events.forEach((e) => {
    map[e.type] = (map[e.type] || 0) + 1;
  });
  return Object.entries(map).map(([type, count]) => ({ type, count }));
}

function typeColor(type) {
  const m = {
    营销: "#2563eb",
    部署: "#ea580c",
    运维: "#16a34a",
    培训: "#7c3aed",
    会议: "#d97706",
  };
  return m[type] || "#6b7280";
}

function normalizePerson(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}
function formatPerson(val) {
  const arr = normalizePerson(val);
  return arr.length ? arr.join("、") : "--";
}

const weekStats = computed(() => {
  const dates = new Set(weekDays.value.map((d) => d.date));
  const events = calendarEvents.value.filter((e) => dates.has(e.date));
  const byType = {},
    byPerson = {};
  events.forEach((e) => {
    byType[e.type] = (byType[e.type] || 0) + 1;
    const persons = normalizePerson(e.person);
    persons.forEach((p) => {
      if (!byPerson[p]) byPerson[p] = { total: 0, types: {} };
      byPerson[p].total++;
      byPerson[p].types[e.type] = (byPerson[p].types[e.type] || 0) + 1;
    });
  });
  return {
    total: events.length,
    byType: Object.entries(byType).map(([t, c]) => ({
      type: t,
      count: c,
      color: typeColor(t),
    })),
    byPerson: Object.entries(byPerson).map(([p, d]) => ({
      person: p,
      total: d.total,
      types: Object.entries(d.types).map(([t, c]) => ({
        type: t,
        count: c,
        color: typeColor(t),
      })),
    })),
  };
});

function prevWeek() {
  currentMonday.setDate(currentMonday.getDate() - 7);
  weekDays.value = buildWeekDays(currentMonday);
  fetchCalendar();
}
function nextWeek() {
  currentMonday.setDate(currentMonday.getDate() + 7);
  weekDays.value = buildWeekDays(currentMonday);
  fetchCalendar();
}

onMounted(fetchCalendar);

defineExpose({
  weekDays,
  calendarEvents,
  currentMonday,
  fetchCalendar,
  weekStats,
  normalizePerson,
  formatPerson,
});
</script>

<style scoped>
.week-calendar {
  width: 100%;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}
.cal-header {
  display: flex;
  background: var(--color-bg-alt);
  border-bottom: 1px solid var(--color-border);
}
.cal-day-header {
  flex: 1;
  text-align: center;
  padding: 8px 4px;
  border-right: 1px solid var(--color-border);
}
.cal-day-header:last-child {
  border-right: none;
}
.cal-day-header.today {
  background: var(--color-brand-dim);
  border-bottom: 2px solid var(--color-brand);
}
.day-name {
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  font-weight: var(--weight-semibold);
}
.day-date {
  font-size: var(--text-sm);
  color: var(--color-text);
  font-weight: var(--weight-bold);
  margin-top: 2px;
}
.cal-day-header.today .day-name,
.cal-day-header.today .day-date {
  color: var(--color-brand);
}
.cal-day-header.weekend .day-name,
.cal-day-header.weekend .day-date {
  color: var(--color-text-muted);
}
.cal-body {
  display: flex;
  flex-direction: column;
}
.cal-row {
  display: flex;
  border-bottom: 1px solid var(--color-border);
}
.cal-row:last-child {
  border-bottom: none;
}
.cal-time-label {
  width: 54px;
  min-width: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  background: var(--color-bg-alt);
  border-right: 1px solid var(--color-border);
  font-weight: var(--weight-medium);
}
.cal-cell {
  flex: 1;
  height: 160px;
  padding: 6px;
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 3px;
  cursor: pointer;
  transition: background var(--duration-fast);
  overflow-y: auto;
}
.cal-cell:hover {
  background: var(--color-bg-alt);
}
.cal-cell:last-child {
  border-right: none;
}
.cal-cell.today {
  background: var(--color-brand-dim);
}
.cal-cell.weekend {
  background: var(--color-bg-alt);
  cursor: default;
}
.cal-summary-row {
  border-bottom: none !important;
  background: var(--color-bg-alt);
}
.cal-summary-cell {
  flex: 1;
  text-align: center;
  padding: 6px 4px;
  border-right: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
}
.cal-summary-cell:last-child {
  border-right: none;
}
.cal-summary-cell.today {
  background: var(--color-brand-dim);
}
.sum-type {
  font-size: 10px;
  white-space: nowrap;
}
.sum-sep {
  margin: 0 4px;
  color: var(--color-border);
}
.sum-tag {
  font-weight: 500;
}
.sum-num {
  font-weight: 700;
  margin-left: 1px;
}
.sum-empty {
  font-size: 11px;
  color: var(--color-text-muted);
}
.event-chip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 5px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: transform 0.1s;
  color: #fff;
  font-size: var(--text-xs);
  font-weight: var(--weight-medium);
}
.event-chip:hover {
  transform: scale(1.03);
  filter: brightness(1.1);
}
.chip-top {
  display: flex;
  align-items: center;
  gap: 4px;
}
.chip-type-tag {
  font-weight: var(--weight-bold);
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.25);
  flex-shrink: 0;
}
.chip-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: var(--weight-semibold);
}
.chip-bot {
  display: flex;
  gap: 4px;
  font-size: 10px;
  opacity: 0.85;
}
.add-hint {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--color-bg-alt);
  color: var(--color-text-muted);
  font-size: 16px;
  line-height: 22px;
  text-align: center;
  margin-top: auto;
  cursor: pointer;
  flex-shrink: 0;
  align-self: center;
  transition: all 0.15s;
}
.add-hint:hover {
  background: var(--color-brand);
  color: #fff;
}
</style>
