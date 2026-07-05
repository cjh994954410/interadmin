<template>
  <a-spin :spinning="sysConfigLoading">
    <a-card title="安全设置" size="small" style="margin-bottom: 16px">
      <a-form layout="inline" style="flex-wrap: wrap; gap: 12px">
        <a-form-item label="密码最小长度"
          ><a-input-number
            v-model:value="sysConfig.passwordMinLength"
            :min="6"
            :max="32"
            style="width: 100px"
        /></a-form-item>
        <a-form-item label="账户锁定阈值"
          ><a-input-number
            v-model:value="sysConfig.accountLockThreshold"
            :min="3"
            :max="20"
            style="width: 80px"
          />
          次</a-form-item
        >
        <a-form-item label="锁定时长"
          ><a-input-number
            v-model:value="sysConfig.accountLockMinutes"
            :min="5"
            :max="1440"
            style="width: 80px"
          />
          分钟</a-form-item
        >
      </a-form>
    </a-card>
    <a-card title="会话设置" size="small" style="margin-bottom: 16px">
      <a-form layout="inline">
        <a-form-item label="登录有效期"
          ><a-input-number
            v-model:value="sysConfig.sessionExpireDays"
            :min="1"
            :max="90"
            style="width: 80px"
          />
          天</a-form-item
        >
        <a-form-item label="IP限流阈值"
          ><a-input-number
            v-model:value="sysConfig.ipRateLimitMax"
            :min="3"
            :max="50"
            style="width: 80px"
          />
          次/分钟</a-form-item
        >
      </a-form>
    </a-card>
    <a-card title="通用设置" size="small" style="margin-bottom: 16px">
      <a-form layout="inline">
        <a-form-item label="默认分页大小"
          ><a-input-number
            v-model:value="sysConfig.pageSize"
            :min="10"
            :max="100"
            style="width: 80px"
        /></a-form-item>
      </a-form>
    </a-card>
    <a-card title="仪表盘环形图上限" size="small" style="margin-bottom: 16px">
      <a-form layout="inline" style="flex-wrap: wrap; gap: 12px">
        <a-form-item label="上线客户数上限"
          ><a-input-number
            v-model:value="sysConfig.ringOpsMax"
            :min="1"
            :max="9999"
            style="width: 90px"
        /></a-form-item>
        <a-form-item label="服务对接客户数上限"
          ><a-input-number
            v-model:value="sysConfig.ring1p1Max"
            :min="1"
            :max="9999"
            style="width: 90px"
        /></a-form-item>
        <a-form-item label="活跃客户数上限"
          ><a-input-number
            v-model:value="sysConfig.ringActiveMax"
            :min="1"
            :max="9999"
            style="width: 90px"
        /></a-form-item>
        <a-form-item label="ERP客户数上限"
          ><a-input-number
            v-model:value="sysConfig.ringErpMax"
            :min="1"
            :max="9999"
            style="width: 90px"
        /></a-form-item>
      </a-form>
    </a-card>
    <a-button type="primary" @click="saveSysConfig" :loading="sysConfigSaving"
      >保存配置</a-button
    >
  </a-spin>
</template>

<script setup>
import { ref, reactive, onMounted } from "vue";
import { message } from "ant-design-vue";
import api from "@/api";

const sysConfig = reactive({
  passwordMinLength: 8,
  accountLockThreshold: 5,
  accountLockMinutes: 15,
  sessionExpireDays: 7,
  ipRateLimitMax: 8,
  pageSize: 20,
  ringOpsMax: 300,
  ring1p1Max: 300,
  ringActiveMax: 300,
  ringErpMax: 300,
});
const sysConfigLoading = ref(false);
const sysConfigSaving = ref(false);

async function fetchSysConfig() {
  sysConfigLoading.value = true;
  try {
    const res = await api.configApi.get();
    Object.assign(sysConfig, res.data || res);
  } catch (_) {
  } finally {
    sysConfigLoading.value = false;
  }
}

async function saveSysConfig() {
  sysConfigSaving.value = true;
  try {
    await api.configApi.update({ ...sysConfig });
    message.success("系统配置已保存");
  } catch (_) {
    message.error("保存失败");
  } finally {
    sysConfigSaving.value = false;
  }
}

onMounted(fetchSysConfig);
</script>
