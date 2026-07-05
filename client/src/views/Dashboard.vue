<template>
  <div class="dashboard">
    <!-- Card 1: Line Chart (60%) + Ring Charts (40%) -->
    <a-card
      size="small"
      style="margin-bottom: 20px"
      :loading="chartLoading || ringLoading"
    >
      <template #title>
        <div
          style="
            display: flex;
            justify-content: space-between;
            align-items: center;
          "
        >
          <span
            >上线客户趋势 ({{
              selectedYear ? selectedYear + "年" : "近3年"
            }})</span
          >
          <a-select
            v-model:value="selectedYear"
            size="small"
            style="width: 110px"
            :options="yearOptions"
            @change="onYearChange"
          />
        </div>
      </template>
      <div class="chart-row">
        <!-- Left: Line Chart -->
        <div class="chart-left">
          <div v-if="trendData" style="position: relative">
            <svg
              :viewBox="`0 0 ${svgW} ${svgH}`"
              style="width: 100%; height: 340px; font-family: system-ui"
            >
              <defs>
                <linearGradient id="cumAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#2563eb" stop-opacity="0.18" />
                  <stop
                    offset="100%"
                    stop-color="#2563eb"
                    stop-opacity="0.01"
                  />
                </linearGradient>
              </defs>
              <!-- Grid lines -->
              <line
                v-for="i in 5"
                :key="'g' + i"
                :x1="70"
                :y1="chartTop + ((i - 1) * chartH) / 4"
                :x2="svgW - 20"
                :y2="chartTop + ((i - 1) * chartH) / 4"
                stroke="#f0f0f0"
                stroke-width="1"
              />
              <!-- Y axis labels -->
              <text
                v-for="(v, i) in yLabels"
                :key="'y' + i"
                :x="64"
                :y="chartTop + 5 + (i * chartH) / 4"
                text-anchor="end"
                font-size="11"
                fill="#64748b"
              >
                {{ v }}
              </text>
              <!-- Right Y axis labels -->
              <text
                v-for="(v, i) in cumYLabels"
                :key="'ry' + i"
                :x="svgW - 20"
                :y="chartTop + 5 + (i * chartH) / 4"
                text-anchor="end"
                font-size="11"
                fill="#2563eb"
              >
                {{ v }}
              </text>
              <!-- X axis labels -->
              <text
                v-for="(l, i) in trendData.labels"
                :key="'x' + i"
                v-show="showXLabel(i)"
                :x="xLabelX(i)"
                :y="svgH - 4"
                text-anchor="middle"
                font-size="10"
                :fill="xLabelColor(i)"
                :font-weight="xLabelWeight(i)"
              >
                {{ l.slice(0, 7) }}
              </text>
              <!-- Cumulative area fill -->
              <path v-if="cumAreaD" :d="cumAreaD" fill="url(#cumAreaGrad)" />
              <!-- Cumulative line (smooth curve) -->
              <path
                v-if="smoothCumLinePath"
                :d="smoothCumLinePath"
                fill="none"
                stroke="#2563eb"
                stroke-width="2.5"
                stroke-linejoin="round"
                stroke-linecap="round"
              />
              <!-- Bar chart: monthly ops count -->
              <rect
                v-for="(v, i) in trendData.ops"
                :key="'b' + i"
                :x="barCenterX(i) - barW / 2"
                :y="barChartY(v)"
                :width="barW"
                :height="trendBarH(v)"
                fill="#f59e0b"
                :opacity="hoverIdx === i ? 0.9 : 0.78"
                rx="2"
                @mouseenter="hoverIdx = i"
                @mouseleave="hoverIdx = -1"
                style="cursor: pointer; transition: opacity 0.15s ease"
              >
                <title>
                  {{ trendData.labels[i] }}: 上线 {{ v }} 个 | 累计
                  {{ cumulativeOps[i] }} 个
                </title>
              </rect>
              <!-- Cumulative data points -->
              <circle
                v-for="(v, i) in cumulativeOps"
                :key="'c' + i"
                :cx="barCenterX(i)"
                :cy="cumChartY(v)"
                :r="hoverIdx === i ? 6 : 3"
                :fill="hoverIdx === i ? '#2563eb' : '#fff'"
                stroke="#2563eb"
                stroke-width="2"
                @mouseenter="hoverIdx = i"
                @mouseleave="hoverIdx = -1"
                style="cursor: pointer"
              >
                <title>累计: {{ v }} 个</title>
              </circle>
              <!-- Tooltip -->
              <g
                v-if="hoverIdx >= 0"
                :transform="`translate(${tooltipX},${tooltipY})`"
              >
                <rect
                  x="-110"
                  y="-28"
                  width="220"
                  height="22"
                  rx="5"
                  fill="#0f172a"
                />
                <text
                  x="0"
                  y="-13"
                  text-anchor="middle"
                  font-size="11"
                  fill="#fff"
                  font-weight="600"
                >
                  {{ trendData.labels[hoverIdx] }} → 上线
                  {{ trendData.ops[hoverIdx] }} / 累计
                  {{ cumulativeOps[hoverIdx] }} 个
                </text>
              </g>
            </svg>
          </div>
          <a-empty v-else description="暂无数据" />
        </div>

        <!-- Right: Concentric Ring Chart -->
        <div class="chart-right">
          <div v-if="ringCharts.length" class="rings-container">
            <svg
              :viewBox="`0 0 ${ringSvgW} ${ringSvgH}`"
              style="width: 100%; height: 100%; font-family: system-ui"
            >
              <!-- 5 concentric rings with hover -->
              <g
                v-for="(ring, idx) in ringCharts"
                :key="idx"
                @mouseenter="hoverRing = idx"
                @mouseleave="hoverRing = -1"
                :style="{ cursor: 'pointer' }"
              >
                <!-- Track (always gray background) -->
                <circle
                  :cx="ringCx"
                  :cy="ringCy"
                  :r="ringRadii[idx]"
                  fill="none"
                  stroke="#e5e7eb"
                  :stroke-width="ringSw"
                  :opacity="hoverRing === -1 || hoverRing === idx ? 1 : 0.35"
                  style="transition: opacity 0.25s ease"
                />

                <!-- Progress arc: rings 1-4 -->
                <circle
                  v-if="ring.type === 'single'"
                  :cx="ringCx"
                  :cy="ringCy"
                  :r="ringRadii[idx]"
                  fill="none"
                  :stroke="ring.color"
                  :stroke-width="hoverRing === idx ? ringSw + 3 : ringSw"
                  :stroke-dasharray="ringCircs[idx]"
                  :stroke-dashoffset="
                    ringCircs[idx] * (1 - Math.min(1, ring.value / ring.max))
                  "
                  transform="rotate(-90 155 165)"
                  stroke-linecap="round"
                  :opacity="hoverRing === -1 || hoverRing === idx ? 1 : 0.4"
                  style="transition: all 0.25s ease"
                />

                <!-- Progress arcs: ring 5 (paid/free split) -->
                <template v-if="ring.type === 'split'">
                  <path
                    v-if="ring.paid > 0"
                    :d="
                      arcPath(ringCx, ringCy, ringRadii[idx], 0, ring.paidFrac)
                    "
                    fill="none"
                    :stroke="ring.paidColor"
                    :stroke-width="hoverRing === idx ? ringSw + 3 : ringSw"
                    stroke-linecap="round"
                    :opacity="hoverRing === -1 || hoverRing === idx ? 1 : 0.4"
                    style="transition: all 0.25s ease"
                  />
                  <path
                    v-if="ring.free > 0"
                    :d="
                      arcPath(
                        ringCx,
                        ringCy,
                        ringRadii[idx],
                        ring.paidFrac,
                        ring.totalFrac,
                      )
                    "
                    fill="none"
                    :stroke="ring.freeColor"
                    :stroke-width="hoverRing === idx ? ringSw + 3 : ringSw"
                    stroke-linecap="round"
                    :opacity="hoverRing === -1 || hoverRing === idx ? 1 : 0.4"
                    style="transition: all 0.25s ease"
                  />
                </template>

                <!-- Native tooltip -->
                <title>
                  {{ ring.label }}:
                  {{
                    ring.type === "split"
                      ? ring.paid + "/" + ring.free
                      : ring.value
                  }}（{{ ringPct(idx) }}%）
                </title>
              </g>

              <!-- Center decorative dot -->
              <circle :cx="ringCx" :cy="ringCy" r="4" fill="#e5e7eb" />
              <circle :cx="ringCx" :cy="ringCy" r="2" fill="#94a3b8" />

              <!-- Hover tooltip card -->
              <g
                v-if="hoverRing >= 0"
                :transform="`translate(${ringSvgW / 2 - 60}, 12)`"
              >
                <rect
                  x="0"
                  y="0"
                  width="120"
                  height="52"
                  rx="6"
                  fill="#0f172a"
                  opacity="0.92"
                />
                <text
                  :x="60"
                  :y="20"
                  text-anchor="middle"
                  font-size="11"
                  fill="#94a3b8"
                >
                  {{ ringCharts[hoverRing].label }}
                </text>
                <text
                  :x="60"
                  :y="40"
                  text-anchor="middle"
                  font-size="16"
                  font-weight="800"
                  :fill="
                    ringCharts[hoverRing].type === 'split'
                      ? ringCharts[hoverRing].paidColor
                      : ringCharts[hoverRing].color
                  "
                >
                  {{
                    ringCharts[hoverRing].type === "split"
                      ? ringCharts[hoverRing].paid +
                        " / " +
                        ringCharts[hoverRing].free
                      : ringCharts[hoverRing].value
                  }}
                  <tspan font-size="11" font-weight="400" fill="#94a3b8">
                    · {{ ringPct(hoverRing) }}%
                  </tspan>
                </text>
              </g>

              <!-- Right-side legend -->
              <g
                v-for="(ring, idx) in ringCharts"
                :key="'l' + idx"
                @mouseenter="hoverRing = idx"
                @mouseleave="hoverRing = -1"
                :style="{ cursor: 'pointer' }"
                :opacity="hoverRing === -1 || hoverRing === idx ? 1 : 0.5"
                style="transition: opacity 0.2s"
              >
                <circle
                  :cx="ringCx + ringRadii[0] + 28"
                  :cy="labelY(idx)"
                  r="5"
                  :fill="ring.type === 'split' ? ring.paidColor : ring.color"
                />
                <text
                  :x="ringCx + ringRadii[0] + 40"
                  :y="labelY(idx) + 4"
                  font-size="12"
                  fill="#475569"
                >
                  {{ ring.label }}
                  <tspan
                    font-weight="700"
                    :fill="ring.type === 'split' ? ring.paidColor : ring.color"
                  >
                    {{
                      ring.type === "split"
                        ? " " + ring.paid + "/" + ring.free
                        : " " + ring.value
                    }}
                  </tspan>
                </text>
              </g>
            </svg>
          </div>
          <a-empty
            v-else
            description="暂无数据"
            :image-style="{ height: '40px' }"
          />
          <!-- Paid customer health bar -->
          <div
            v-if="summaryData.paid > 0"
            style="margin-top: 12px; padding: 0 8px; width: 100%"
          >
            <div
              style="
                display: flex;
                justify-content: space-between;
                font-size: 11px;
                color: #64748b;
                margin-bottom: 4px;
              "
            >
              <span>收费客户 {{ summaryData.paid }}个</span>
              <span
                >需关注
                {{
                  (summaryData.warning || 0) + (summaryData.abnormal || 0)
                }}个</span
              >
            </div>
            <div
              style="
                height: 10px;
                background: #e5e7eb;
                border-radius: 5px;
                overflow: hidden;
                position: relative;
              "
            >
              <div
                :style="{
                  width: paidWarningPct + '%',
                  height: '100%',
                  background: summaryData.warning > 0 ? '#ea580c' : '#d97706',
                  borderRadius: '5px',
                  transition: 'width 0.3s ease',
                }"
              />
            </div>
          </div>
        </div>
      </div>
    </a-card>

    <!-- Card 2: Weekly Calendar -->
    <WeekCalendar
      ref="calRef"
      @add-event="(d, p) => eventModalRef?.open(d, p)"
      @edit-event="(e) => eventModalRef?.edit(e)"
      @open-stats="statsOpen = true"
      @generate-report="weeklyReportOpen = true"
    />

    <!-- Weekly Stats Modal -->
    <WeeklyStatsModal v-model:open="statsOpen" :weekStats="weekStats" />

    <!-- AI Weekly Report Modal -->
    <AIWeeklyReportModal
      v-model:open="weeklyReportOpen"
      :monday="currentMonday"
    />

    <!-- Module Bar Charts (shared component) -->
    <a-row :gutter="16" class="widgets-row">
      <ModuleBarWidget
        title="需求管理"
        color="#2563eb"
        link="/requirements"
        :items="reqItems"
      />
      <ModuleBarWidget
        title="客户营销"
        color="#7c3aed"
        link="/customers"
        :items="crmItems"
      />
      <ModuleBarWidget
        title="部署跟踪"
        color="#ea580c"
        link="/deployments"
        :items="deployItems"
      />
      <ModuleBarWidget
        title="存量管理"
        color="#16a34a"
        link="/ops"
        :items="opsItems"
      />
    </a-row>
  </div>

  <!-- Event Modal -->
  <EventModal
    ref="eventModalRef"
    @saved="calRef?.fetchCalendar()"
    @deleted="calRef?.fetchCalendar()"
  />
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { message } from "ant-design-vue";
import api, { reportApi } from "../api";
import { extractData } from "../api/helpers";
import { useAuthStore } from "../stores/useAuth";
import ModuleBarWidget from "../components/dashboard/ModuleBarWidget.vue";
import WeekCalendar from "../components/dashboard/WeekCalendar.vue";
import WeeklyStatsModal from "../components/dashboard/WeeklyStatsModal.vue";
import AIWeeklyReportModal from "../components/dashboard/AIWeeklyReportModal.vue";
import EventModal from "../components/dashboard/EventModal.vue";

const router = useRouter();
const authStore = useAuthStore();
const userPermissions = computed(() => authStore.user?.permissions || {});

// ==================== Ring Charts ====================
const ringLoading = ref(false);
const summaryData = ref({});
const ringMaxConfig = ref({});

// Concentric ring geometry
const ringSvgW = 380;
const ringSvgH = 340;
const ringCx = 155;
const ringCy = 165;
const ringSw = 13;
const ringRadii = [100, 81, 62, 43, 24]; // outer → inner
const ringCircs = ringRadii.map((r) => 2 * Math.PI * r);
const hoverRing = ref(-1);

function ringPct(idx) {
  const ring = ringCharts.value[idx];
  if (!ring) return 0;
  const val = ring.type === "split" ? ring.paid + ring.free : ring.value;
  return Math.round(Math.min(100, (val / ring.max) * 100));
}

function labelY(idx) {
  return ringCy - 68 + idx * 34;
}

function arcPath(cx, cy, r, startFrac, endFrac) {
  const toRad = (frac) => -Math.PI / 2 + 2 * Math.PI * frac;
  const sx = cx + r * Math.cos(toRad(startFrac));
  const sy = cy + r * Math.sin(toRad(startFrac));
  const ex = cx + r * Math.cos(toRad(endFrac));
  const ey = cy + r * Math.sin(toRad(endFrac));
  const large = endFrac - startFrac > 0.5 ? 1 : 0;
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

const ringCharts = computed(() => {
  const s = summaryData.value || {};
  const m = ringMaxConfig.value || {};
  const paid = s.paid ?? 0;
  const free = s.free ?? 0;
  const opsMax = m.ringOpsMax ?? 300;
  const sum = paid + free || 1;
  return [
    {
      type: "single",
      label: "上线总数",
      value: s.total ?? 0,
      max: opsMax,
      color: "#2563eb",
    },
    {
      type: "single",
      label: "活跃客户",
      value: s.active ?? 0,
      max: m.ringActiveMax ?? 300,
      color: "#0891b2",
    },
    {
      type: "split",
      label: "收费/免费",
      paid,
      free,
      max: s.total || 1,
      paidFrac: s.total ? paid / s.total : 0,
      totalFrac: Math.min(1, s.total ? sum / s.total : 0),
      paidColor: "#10b981",
      freeColor: "#94a3b8",
    },
    {
      type: "single",
      label: "服务对接",
      value: s.onePlusOne ?? 0,
      max: m.ring1p1Max ?? 300,
      color: "#7c3aed",
    },
    {
      type: "single",
      label: "ERP已对接",
      value: s.hasERP ?? 0,
      max: m.ringErpMax ?? 300,
      color: "#16a34a",
    },
  ];
});

const paidWarningPct = computed(() => {
  const paid = summaryData.value?.paid || 0;
  const warning =
    (summaryData.value?.warning || 0) + (summaryData.value?.abnormal || 0);
  if (!paid) return 0;
  return Math.min(100, (warning / paid) * 100);
});

async function fetchRingData() {
  ringLoading.value = true;
  try {
    const year = selectedYear.value;
    const [sumRes, cfgRes] = await Promise.all([
      api.stats.opsSummary(year || undefined),
      api.configApi.get(),
    ]);
    summaryData.value = sumRes.data || sumRes || {};
    ringMaxConfig.value = cfgRes.data || cfgRes || {};
  } catch (e) {
    // keep defaults
  } finally {
    ringLoading.value = false;
  }
}

const statsOpen = ref(false);
const currentMonday = computed(() => calRef.value?.currentMonday || new Date());
const weeklyReportOpen = ref(false);
const calRef = ref(null);
const eventModalRef = ref(null);
const weekStats = computed(() => {
  const events = calRef.value?.calendarEvents || [];
  const dates = new Set((calRef.value?.weekDays || []).map((d) => d.date));
  const filtered = events.filter((e) => dates.has(e.date));
  const byType = {},
    byPerson = {};
  filtered.forEach((e) => {
    byType[e.type] = (byType[e.type] || 0) + 1;
    if (!byPerson[e.person]) byPerson[e.person] = { total: 0, types: {} };
    byPerson[e.person].total++;
    byPerson[e.person].types[e.type] =
      (byPerson[e.person].types[e.type] || 0) + 1;
  });
  const typeColor = (t) =>
    ({
      营销: "#2563eb",
      部署: "#ea580c",
      运维: "#16a34a",
      培训: "#7c3aed",
      会议: "#d97706",
    })[t] || "#6b7280";
  return {
    total: filtered.length,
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

// ==================== Module Widgets ====================
const reqItems = ref([
  { label: "撰写", value: "--", color: "#fa8c16" },
  { label: "已提交", value: "--", color: "#2563eb" },
  { label: "跟进中", value: "--", color: "#7c3aed" },
  { label: "受阻", value: "--", color: "#dc2626" },
]);
const crmItems = ref([
  { label: "接触中", value: "--", color: "#2563eb" },
  { label: "洽谈中", value: "--", color: "#7c3aed" },
  { label: "已上线", value: "--", color: "#16a34a" },
  { label: "转化失败", value: "--", color: "#dc2626" },
]);
const deployItems = ref([
  { label: "待部署", value: "--", color: "#ea580c" },
  { label: "部署中", value: "--", color: "#2563eb" },
  { label: "测试中", value: "--", color: "#16a34a" },
  { label: "受阻", value: "--", color: "#dc2626" },
]);
const opsItems = ref([
  { label: "存量客户", value: "--", color: "#1a3d7c" },
  { label: "正常", value: "--", color: "#16a34a" },
  { label: "需关注", value: "--", color: "#ea580c" },
  { label: "异常", value: "--", color: "#dc2626" },
]);

// ==================== On Mount ====================
onMounted(async () => {
  fetchMonthly();
  fetchRingData();
  // Fetch full summary for module bar widgets
  let s = {};
  try {
    const r = await api.stats.summary();
    s = r.data || r || {};
  } catch (_) {}
  const req = s?.requirements || {};
  const crm = s?.customers || {};
  const dep = s?.deployments || {};
  const ops = s?.ops || {};

  reqItems.value = [
    { label: "撰写", value: req.draft || 0, color: "#fa8c16" },
    { label: "已提交", value: req.submitted || 0, color: "#2563eb" },
    { label: "跟进中", value: req.following || 0, color: "#7c3aed" },
    { label: "受阻", value: req.blocked || 0, color: "#dc2626" },
  ];
  crmItems.value = [
    { label: "接触中", value: crm.contact || 0, color: "#2563eb" },
    { label: "洽谈中", value: crm.negotiation || 0, color: "#7c3aed" },
    { label: "已上线", value: crm.deployed || 0, color: "#16a34a" },
    { label: "转化失败", value: crm.failed || 0, color: "#dc2626" },
  ];
  deployItems.value = [
    { label: "待部署", value: dep.preparing || 0, color: "#ea580c" },
    { label: "部署中", value: dep.deploying || 0, color: "#2563eb" },
    { label: "测试中", value: dep.testing || 0, color: "#16a34a" },
    { label: "受阻", value: dep.blocked || 0, color: "#dc2626" },
  ];
  opsItems.value = [
    { label: "存量客户", value: ops.total || 0, color: "#1a3d7c" },
    { label: "正常", value: ops.normal || 0, color: "#16a34a" },
    { label: "需关注", value: ops.warning || 0, color: "#ea580c" },
    { label: "异常", value: ops.abnormal || 0, color: "#dc2626" },
  ];
});

// ==================== Year Filter ====================
const selectedYear = ref(null); // null = 近三年; "2025" = 单年
const yearOptions = [
  { value: null, label: "近三年" },
  { value: "2023", label: "2023年" },
  { value: "2024", label: "2024年" },
  { value: "2025", label: "2025年" },
  { value: "2026", label: "2026年" },
];
const isSingleYear = computed(() => selectedYear.value !== null);

function onYearChange() {
  fetchMonthly();
  fetchRingData();
}

// ==================== Bar + Cumulative Line Chart ====================
const trendData = ref(null);
const chartLoading = ref(false);
const hoverIdx = ref(-1);

const svgW = 960;
const svgH = 340;
const chartLeft = 72;
const chartRight = 24;
const chartTop = 20;
const chartBottom = 28;
const chartW = svgW - chartLeft - chartRight;
const chartH = svgH - chartTop - chartBottom;

const trendMonths = computed(() => trendData.value?.labels?.length || 36);

// Left Y axis scale (for bar chart, based on monthly ops)
const opsMax = computed(() => {
  const barMax = Math.max(...(trendData.value?.ops || [0]), 0);
  return barMax === 0 ? 5 : Math.ceil(barMax * 1.2);
});

// Right Y axis scale (for cumulative line, based on cumulative ops)
const cumMax = computed(() => {
  const max = Math.max(...(cumulativeOps.value || [0]), 0);
  return max === 0 ? 5 : Math.ceil(max * 1.2);
});

const yLabels = computed(() => {
  const m = opsMax.value;
  const step = Math.ceil(m / 4) || 1;
  return [
    m,
    Math.max(0, m - step),
    Math.max(0, m - step * 2),
    Math.max(0, m - step * 3),
    0,
  ];
});

const cumYLabels = computed(() => {
  const m = cumMax.value;
  const step = Math.ceil(m / 4) || 1;
  return [
    m,
    Math.max(0, m - step),
    Math.max(0, m - step * 2),
    Math.max(0, m - step * 3),
    0,
  ];
});

// Y position for bar chart values (uses left axis opsMax)
function barChartY(v) {
  return chartTop + chartH - (v / opsMax.value) * chartH;
}

// Y position for cumulative line values (uses right axis cumMax)
function cumChartY(v) {
  return chartTop + chartH - (v / cumMax.value) * chartH;
}

// ── Bar chart parameters ──
const barW = 14;

function barCenterX(i) {
  return xPos(i);
}
function trendBarH(v) {
  return Math.max(0, (v / opsMax.value) * chartH);
}

// ── Cumulative ops (running total) ──
const cumulativeOps = computed(() => {
  if (!trendData.value?.ops) return [];
  let sum = 0;
  return trendData.value.ops.map((v) => (sum += v));
});

/** Catmull-Rom → cubic bezier 平滑曲线 SVG path */
function catmullRomPath(points) {
  if (points.length < 2) return "";
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

const smoothCumLinePath = computed(() => {
  if (!cumulativeOps.value?.length) return "";
  const pts = cumulativeOps.value.map((v, i) => [barCenterX(i), cumChartY(v)]);
  return catmullRomPath(pts);
});

const cumAreaD = computed(() => {
  const line = smoothCumLinePath.value;
  if (!line) return "";
  const n = cumulativeOps.value.length;
  const rightX = barCenterX(n - 1);
  const bottomY = svgH - chartBottom;
  return line + ` L ${rightX} ${bottomY} L ${barCenterX(0)} ${bottomY} Z`;
});

// ── X axis label helpers ──
function showXLabel(i) {
  if (trendMonths.value <= 12) return true;
  return i % 3 === 0 || i === trendMonths.value - 1;
}
function xPos(i) {
  const n = Math.max(2, trendMonths.value);
  return chartLeft + (i / (n - 1)) * chartW;
}
function xLabelX(i) {
  return xPos(i);
}
function xLabelColor(i) {
  if (trendMonths.value <= 12) return "#64748b";
  return i % 12 === 0 ? "#2563eb" : "#94a3b8";
}
function xLabelWeight(i) {
  if (trendMonths.value <= 12) return "400";
  return i % 12 === 0 ? "600" : "400";
}

// ── Tooltip ──
const tooltipX = computed(() =>
  hoverIdx.value >= 0
    ? Math.min(svgW - 70, Math.max(70, barCenterX(hoverIdx.value)))
    : 0,
);
const tooltipY = computed(() =>
  hoverIdx.value >= 0
    ? Math.max(10, barChartY(trendData.value?.ops[hoverIdx.value] || 0) - 16)
    : 0,
);

// ── Data fetching ──
async function fetchMonthly() {
  chartLoading.value = true;
  try {
    const year = selectedYear.value;
    const res = await api.stats.monthly(year ? 12 : 36, year || undefined);
    trendData.value = res.data || res;
  } catch (e) {
    message.error("加载趋势数据失败");
  } finally {
    chartLoading.value = false;
  }
}
</script>

<style scoped>
.dashboard {
  /* max-width/margin 由 AppLayout .content 统一提供，无需重复 */
}

/* ── Chart Row (Line + Rings) ── */
.chart-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.chart-left {
  flex: 6;
  min-width: 0;
}
.chart-right {
  flex: 4;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.rings-container {
  width: 100%;
  max-width: 380px;
  max-height: 340px;
}
@media (max-width: 768px) {
  .chart-row {
    flex-direction: column;
    gap: 16px;
  }
  .chart-right {
    max-height: 360px;
  }
  .rings-container {
    max-width: 340px;
    margin: 0 auto;
  }
}

/* ── Weekly Calendar ── */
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

/* ── Module Bar Charts ── */
.widget-card {
  height: 100%;
  min-height: 210px;
}
.module-header {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
  margin-bottom: var(--space-2);
}
.weekly-report-preview {
  max-height: 60vh;
  overflow-y: auto;
  padding: 16px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}
.weekly-report-preview h2 {
  font-size: 16px;
  color: #1a3d7c;
  margin-top: 16px;
  margin-bottom: 8px;
}
.weekly-report-preview h3 {
  font-size: 14px;
  color: #555;
  margin-top: 12px;
  margin-bottom: 6px;
}
.weekly-report-preview ul {
  padding-left: 20px;
  margin: 4px 0;
}
.weekly-report-preview li {
  margin: 2px 0;
  font-size: 13px;
  line-height: 1.6;
}
.weekly-report-preview p {
  margin: 6px 0;
  font-size: 13px;
  line-height: 1.6;
}

.module-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}
</style>
