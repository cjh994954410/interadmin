<template>
  <a-modal
    v-model:open="visible"
    :title="form.id ? '编辑日程' : '新增日程'"
    width="420px"
  >
    <a-form layout="vertical">
      <a-form-item label="日期时间">
        <a-input
          :value="form.date + ' ' + (form.period === 'AM' ? '上午' : '下午')"
          disabled
        />
      </a-form-item>
      <a-form-item label="人员">
        <a-select
          v-model:value="form.person"
          mode="tags"
          placeholder="输入或选择人员，支持多选"
          :options="personOptions"
          :filter-option="filterPersonOption"
          style="width: 100%"
        />
      </a-form-item>
      <a-form-item label="任务类型">
        <a-select
          v-model:value="form.type"
          mode="combobox"
          placeholder="输入或选择类型"
          :options="typeOptions"
          allowClear
          showSearch
          style="width: 100%"
        />
      </a-form-item>
      <a-form-item label="任务描述">
        <a-input v-model:value="form.label" placeholder="简要描述" />
      </a-form-item>
      <a-form-item label="关联客户（可选）">
        <a-auto-complete
          v-model:value="form.customer"
          placeholder="输入或选择客户"
          :options="filteredCustomerOptions"
          allowClear
          style="width: 100%"
          @search="onCustomerSearch"
        />
      </a-form-item>
    </a-form>
    <template #footer>
      <div style="display: flex; justify-content: space-between">
        <a-button v-if="form.id" danger @click="doDelete">删除日程</a-button>
        <div style="margin-left: auto; display: flex; gap: 8px">
          <a-button @click="visible = false">取消</a-button>
          <a-button type="primary" @click="doSave">保存</a-button>
        </div>
      </div>
    </template>
  </a-modal>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { message } from "ant-design-vue";
import api from "@/api";

const emit = defineEmits(["saved", "deleted"]);

const visible = ref(false);
const form = ref({
  id: null,
  date: "",
  period: "AM",
  person: [],
  type: "营销",
  label: "",
  customer: "",
});
const personOptions = ref([]);
const customerOptionsAll = ref([]);
const filteredCustomerOptions = ref([]);

const typeOptions = [
  { value: "营销", label: "营销" },
  { value: "部署", label: "部署" },
  { value: "运维", label: "运维" },
  { value: "培训", label: "培训" },
  { value: "会议", label: "会议" },
];

function onCustomerSearch(val) {
  if (!val?.trim()) {
    filteredCustomerOptions.value = customerOptionsAll.value.slice(0, 50);
    return;
  }
  const lower = val.toLowerCase();
  filteredCustomerOptions.value = customerOptionsAll.value
    .filter((o) => o.value.toLowerCase().includes(lower))
    .slice(0, 20);
}

function filterPersonOption(input, option) {
  if (!input?.trim()) return true;
  return option.value.toLowerCase().includes(input.toLowerCase());
}

function normalizePerson(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function open(date, period) {
  form.value = {
    id: null,
    date,
    period,
    person: [],
    type: "营销",
    label: "",
    customer: "",
  };
  visible.value = true;
}

function edit(evt) {
  form.value = {
    id: evt._id || evt.id,
    date: evt.date,
    period: evt.period,
    person: normalizePerson(evt.person),
    type: evt.type,
    label: evt.label,
    customer: evt.customer || "",
  };
  visible.value = true;
}

async function doSave() {
  const f = form.value;
  if (!f.person?.length || !f.label) {
    message.warning("请填写人员名称和任务描述");
    return;
  }
  try {
    if (f.id) {
      await api.calendar.update(f.id, {
        person: f.person,
        type: f.type,
        label: f.label,
        customer: f.customer,
      });
    } else {
      await api.calendar.create({
        date: f.date,
        period: f.period,
        person: f.person,
        type: f.type,
        label: f.label,
        customer: f.customer,
      });
    }
    visible.value = false;
    message.success("日程已保存");
    emit("saved");
  } catch (e) {
    message.error(e.response?.data?.message || "保存失败");
  }
}

async function doDelete() {
  if (!form.value.id) return;
  try {
    await api.calendar.delete(form.value.id);
    visible.value = false;
    message.success("日程已删除");
    emit("deleted");
  } catch (e) {
    message.error(e.response?.data?.message || "删除失败");
  }
}

onMounted(async () => {
  try {
    const u = await api.users.list();
    const data = u.data?.data || u.data;
    personOptions.value = (Array.isArray(data) ? data : []).map((x) => ({
      value: x.name,
      label: x.name,
    }));
  } catch (_) {
    personOptions.value = [
      { value: "张三", label: "张三" },
      { value: "李四", label: "李四" },
    ];
  }
  try {
    const [c1, c2, c3] = await Promise.all([
      api.customers.list({ limit: 1000 }),
      api.ops.list({ limit: 1000 }),
      api.deployments.list({ limit: 1000 }),
    ]);
    const names = new Set();
    [c1, c2, c3].forEach((r) => {
      const list = r.data?.data || r.data;
      (Array.isArray(list) ? list : []).forEach((x) => {
        if (x.name) names.add(x.name);
        if (x.customerName) names.add(x.customerName);
      });
    });
    customerOptionsAll.value = [...names].map((n) => ({ value: n, label: n }));
    filteredCustomerOptions.value = customerOptionsAll.value.slice(0, 50);
  } catch (_) {}
});

defineExpose({ open, edit });
</script>
