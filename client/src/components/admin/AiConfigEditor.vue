<template>
  <a-spin :spinning="loading">
    <a-card title="AI 助手模式" size="small" style="margin-bottom: 16px">
      <a-radio-group v-model:value="form.mode" @change="onModeChange">
        <a-radio-button value="local">本地知识库</a-radio-button>
        <a-radio-button value="llm">大模型</a-radio-button>
      </a-radio-group>
      <div style="margin-top: 8px; color: #8c8c8c; font-size: 12px">
        <template v-if="form.mode === 'local'">
          使用内部知识库做关键词检索回答，无需联网，也不消耗 API 费用。
        </template>
        <template v-else>
          调用外部大模型（DeepSeek 或兼容 OpenAI 接口）进行智能问答。
        </template>
      </div>
    </a-card>

    <a-card title="联网查询" size="small" style="margin-bottom: 16px">
      <a-space>
        <a-switch v-model:checked="form.webSearch" />
        <span>允许联网查询</span>
      </a-space>
      <div style="margin-top: 8px; color: #8c8c8c; font-size: 12px">
        开启后，遇到「网点地址 / 电话 / 营业时间 / 联网查一下」等问题时，会先用 Bing
        搜索并把结果作为参考资料交给大模型，末尾附来源链接。知识库能回答的问题不受影响。
      </div>
    </a-card>

    <a-card
      v-if="form.mode === 'llm'"
      title="大模型连接参数"
      size="small"
      style="margin-bottom: 16px"
    >
      <a-form layout="vertical" style="max-width: 560px">
        <a-form-item label="API 地址（LLM_API_URL）">
          <a-input
            v-model:value="form.apiUrl"
            placeholder="https://api.deepseek.com/v1/chat/completions"
          />
          <div class="field-hint">可只填域名，系统会自动补全接口路径。</div>
        </a-form-item>
        <a-form-item label="模型名称（LLM_MODEL）">
          <a-input v-model:value="form.model" placeholder="deepseek-chat" />
        </a-form-item>
        <a-form-item label="API 密钥（LLM_API_KEY）">
          <!-- 已保存：半掩码只读展示，需要时点「更换密钥」 -->
          <template v-if="!editingKey">
            <a-input
              :value="maskedKey || '未配置'"
              readonly
              class="key-display"
              :class="{ 'is-empty': !maskedKey }"
            />
            <a-button type="link" size="small" @click="startEditKey">
              {{ maskedKey ? "更换密钥" : "填写密钥" }}
            </a-button>
          </template>
          <!-- 编辑中：输入新密钥 -->
          <template v-else>
            <a-input-password
              v-model:value="form.apiKey"
              placeholder="粘贴新的 API 密钥（以 sk- 开头）"
              autocomplete="new-password"
            />
            <a-button type="link" size="small" @click="cancelEditKey"
              >取消</a-button
            >
          </template>
          <div class="field-hint">
            出于安全考虑，密钥仅显示前后少量字符；不点击「更换密钥」时，保存不会改动已保存的密钥。
          </div>
        </a-form-item>
        <a-form-item>
          <a-space>
            <a-button size="small" :loading="testing" @click="testConnection"
              >测试连接</a-button
            >
            <span
              v-if="testResult"
              class="test-result"
              :class="testResult.ok ? 'is-ok' : 'is-err'"
              >{{ testResult.text }}</span
            >
          </a-space>
        </a-form-item>
      </a-form>
    </a-card>

    <a-button type="primary" :loading="saving" @click="save">保存配置</a-button>
  </a-spin>
</template>

<script setup>
import { ref, reactive, onMounted } from "vue";
import { message } from "ant-design-vue";
import { configApi } from "@/api";

const loading = ref(false);
const saving = ref(false);
// 半掩码密钥（如 sk-f5a1****3fad）
const maskedKey = ref("");
const editingKey = ref(false);
const testing = ref(false);
const testResult = ref(null);

const form = reactive({
  mode: "local",
  apiUrl: "",
  model: "",
  apiKey: "",
  webSearch: true,
});

function startEditKey() {
  form.apiKey = "";
  editingKey.value = true;
}

function cancelEditKey() {
  form.apiKey = "";
  editingKey.value = false;
}

function onModeChange() {
  cancelEditKey();
}

async function fetchConfig() {
  loading.value = true;
  try {
    const res = await configApi.getAi();
    const data = res.data || res;
    form.mode = data.mode === "llm" ? "llm" : "local";
    form.apiUrl = data.apiUrl || "";
    form.model = data.model || "";
    maskedKey.value = data.apiKeyMasked || "";
    form.webSearch = data.webSearch !== false;
    form.apiKey = "";
    // 尚未配置密钥时，直接进入输入态
    editingKey.value = !maskedKey.value;
  } catch (_) {
    message.error("读取 AI 配置失败");
  } finally {
    loading.value = false;
  }
}

async function testConnection() {
  testing.value = true;
  testResult.value = null;
  try {
    const res = await configApi.testAi();
    const data = res.data || res;
    if (data.ok) {
      testResult.value = {
        ok: true,
        text: `连接成功（${data.latencyMs}ms，模型 ${data.model}，回复「${data.reply}」）`,
      };
    } else {
      testResult.value = { ok: false, text: `连接失败：${data.message}` };
    }
  } catch (_) {
    testResult.value = { ok: false, text: "测试请求失败，请检查服务是否正常" };
  } finally {
    testing.value = false;
  }
}

async function save() {  if (form.mode === "llm" && !form.apiKey.trim() && !maskedKey.value) {
    message.warning("请填写 API 密钥");
    return;
  }
  saving.value = true;
  try {
    await configApi.updateAi({
      mode: form.mode,
      apiUrl: form.apiUrl,
      model: form.model,
      // 留空表示不修改已保存的密钥
      apiKey: form.apiKey.trim(),
      webSearch: form.webSearch,
    });
    message.success("AI 配置已保存，立即生效");
    await fetchConfig();
  } catch (_) {
    message.error("保存失败");
  } finally {
    saving.value = false;
  }
}

onMounted(fetchConfig);
</script>

<style scoped>
.field-hint {
  margin-top: 4px;
  font-size: 12px;
  color: #8c8c8c;
  line-height: 1.4;
}
.key-display {
  width: 320px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  letter-spacing: 0.5px;
}
.key-display.is-empty {
  color: #bfbfbf;
}
.test-result {
  font-size: 12px;
  line-height: 1.4;
  word-break: break-all;
}
.test-result.is-ok {
  color: #389e0d;
}
.test-result.is-err {
  color: #cf1322;
}
</style>
