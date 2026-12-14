<template>
  <div class="ai-chat-wrapper">
    <!-- Floating trigger button -->
    <button
      v-if="canShow"
      class="ai-chat-trigger"
      :class="{ 'is-open': visible }"
      @click="visible = !visible"
      aria-label="AI 助手"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path
          d="M20 2H4C2.9 2 2 2.9 2 4v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"
          fill="currentColor"
        />
        <circle cx="8" cy="10" r="1.5" fill="#fff" />
        <circle cx="12" cy="10" r="1.5" fill="#fff" />
        <circle cx="16" cy="10" r="1.5" fill="#fff" />
      </svg>
    </button>

    <!-- Chat dialog -->
    <Transition name="chat-slide">
      <div v-if="visible" class="ai-chat-dialog">
        <!-- Header -->
        <div class="chat-header">
          <span class="chat-header-title">AI 助手</span>
          <div class="chat-header-actions">
            <button class="chat-btn-icon" title="清除对话" @click="clearChat">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"
                />
              </svg>
            </button>
            <button class="chat-btn-icon" title="关闭" @click="visible = false">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Messages -->
        <div class="chat-body" ref="bodyRef">
          <div v-if="messages.length === 0" class="chat-empty">
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--color-text-muted)"
              stroke-width="1.5"
            >
              <path
                d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"
              />
            </svg>
            <div class="chat-welcome">
              <p class="chat-welcome-title">👋 Hello! I'm the InterAdmin AI Assistant</p>
              <p class="chat-welcome-desc">I can help you with:</p>
              <div class="chat-welcome-caps">
                <span>📖 Platform API documentation</span>
                <span>🏢 Customer & project management</span>
                <span>📊 Dashboard analytics & reporting</span>
                <span>🔧 Deployment & troubleshooting</span>
                <span>✍️ Document generation</span>
                <span>💡 Knowledge base Q&A</span>
              </div>
              <p class="chat-welcome-hint">Type your question below</p>
            </div>
          </div>
          <div
            v-for="(msg, i) in messages"
            :key="i"
            class="chat-msg"
            :class="msg.role"
          >
            <div class="msg-content" v-html="renderMsg(msg.content)" />
          </div>
          <div v-if="loading" class="chat-loading">{{ thinking || "AI 正在思考..." }}</div>
        </div>

        <!-- Input -->
        <div class="chat-input-area">
          <textarea
            v-model="input"
            class="chat-input"
            placeholder="输入您的问题..."
            rows="2"
            @keydown.enter.exact="send"
            @keydown.shift.enter="$event.target.value += '\n'"
          />
          <button
            class="chat-send-btn"
            :disabled="!input.trim() || loading"
            @click="send"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, nextTick, watch, computed } from "vue";
import { useAuthStore } from "../stores/useAuth";
import { chatApi } from "../api";
import { marked } from "marked";
import DOMPurify from "dompurify";

const auth = useAuthStore();
const visible = ref(false);
const input = ref("");
const messages = ref([]);
const loading = ref(false);
// 推理模型的思考提示（后端 SSE 推送 { thinking }）
const thinking = ref("");
const bodyRef = ref(null);

const canShow = computed(() => auth.userLoaded);

function renderMsg(text) {
  if (!text) return "";
  const rawHtml = marked.parse(text, { breaks: true });
  return DOMPurify.sanitize(rawHtml);
}

async function send() {
  const text = input.value.trim();
  if (!text || loading.value) return;
  input.value = "";
  messages.value.push({ role: "user", content: text });
  const aiIdx = messages.value.length;
  messages.value.push({ role: "assistant", content: "" });
  loading.value = true;
  thinking.value = "";
  scrollDown();

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ message: text }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      messages.value[aiIdx].content =
        errData.message || "AI 服务暂时不可用，请稍后重试";
      loading.value = false;
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const result = await reader.read();
      if (result.done) break;
      buffer += decoder.decode(result.value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("data: ")) {
          const data = trimmed.slice(6);
          if (data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.thinking) {
              // 推理模型开始思考：先给出可见提示，避免长时间空白
              thinking.value = parsed.thinking;
              scrollDown();
              continue;
            }
            if (parsed.c) {
              thinking.value = "";
              messages.value[aiIdx].content += parsed.c;
              scrollDown();
            }
          } catch (_) {
            // 忽略无法解析的 SSE 数据块
          }
        }
      }
    }
  } catch (e) {
    messages.value[aiIdx].content = "网络异常，请检查连接后重试";
  } finally {
    loading.value = false;
  }
}

async function clearChat() {
  try {
    await chatApi.clear();
  } catch (_) {
    // 清除对话失败不影响前端状态
  }
  messages.value = [];
}

function scrollDown() {
  nextTick(() => {
    const el = bodyRef.value;
    if (el) el.scrollTop = el.scrollHeight;
  });
}

watch(visible, (v) => {
  if (v) scrollDown();
});
</script>

<style scoped>
.ai-chat-wrapper {
  position: fixed;
  bottom: 0;
  right: 0;
  z-index: 1000;
  pointer-events: none;
}

/* ── Trigger button ── */
.ai-chat-trigger {
  position: absolute;
  bottom: 24px;
  right: 24px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: none;
  background: var(--color-brand, #2563eb);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(37, 99, 235, 0.35);
  transition:
    transform var(--duration-normal, 200ms) var(--ease-out, ease-out),
    box-shadow var(--duration-normal, 200ms);
  pointer-events: auto;
}
.ai-chat-trigger:hover {
  transform: scale(1.08);
  box-shadow: 0 6px 24px rgba(37, 99, 235, 0.45);
}
.ai-chat-trigger.is-open {
  transform: scale(0.9);
  opacity: 0.8;
}

/* ── Dialog ── */
.ai-chat-dialog {
  position: absolute;
  bottom: 88px;
  right: 24px;
  width: 400px;
  height: 500px;
  background: var(--color-surface, #fff);
  border-radius: 12px;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.12),
    0 2px 8px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  pointer-events: auto;
  border: 1px solid var(--color-border, #e2e8f0);
}

/* ── Header ── */
.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border, #e2e8f0);
  flex-shrink: 0;
}
.chat-header-title {
  font-size: var(--text-md, 1rem);
  font-weight: var(--weight-semibold, 600);
  color: var(--color-text, #0f172a);
}
.chat-header-actions {
  display: flex;
  gap: 4px;
}
.chat-btn-icon {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted, #94a3b8);
  transition: background var(--duration-fast, 120ms);
}
.chat-btn-icon:hover {
  background: var(--color-bg-alt, #f1f5f9);
  color: var(--color-text, #0f172a);
}

/* ── Body ── */
.chat-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 0 20px;
}

.chat-welcome {
  text-align: center;
  max-width: 300px;
}

.chat-welcome-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text, #1a1a2e);
  margin-bottom: 12px;
}

.chat-welcome-desc {
  font-size: 13px;
  color: var(--color-text-muted, #94a3b8);
  margin-bottom: 12px;
}

.chat-welcome-caps {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
  margin-bottom: 16px;
}

.chat-welcome-caps span {
  background: var(--color-bg, #f5f6f8);
  border-radius: 16px;
  padding: 5px 12px;
  font-size: 12px;
  color: var(--color-text-secondary, #555);
  white-space: nowrap;
}

.chat-welcome-caps span:hover {
  background: #e8ecf0;
}

.chat-welcome-hint {
  font-size: 12px;
  color: var(--color-text-muted, #94a3b8);
  margin-top: 4px;
}

/* ── Messages ── */
.chat-msg {
  display: flex;
}
.chat-msg.user {
  justify-content: flex-end;
}
.chat-msg.assistant {
  justify-content: flex-start;
}
.msg-content {
  max-width: 80%;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: var(--text-sm, 0.875rem);
  line-height: 1.5;
  word-break: break-word;
}
.chat-msg.user .msg-content {
  background: var(--color-brand, #2563eb);
  color: #fff;
  border-bottom-right-radius: 4px;
}
.chat-msg.assistant .msg-content {
  background: var(--color-bg-alt, #f1f5f9);
  color: var(--color-text, #0f172a);
  border-bottom-left-radius: 4px;
}
.msg-content :deep(pre) {
  background: #1e293b;
  color: #e2e8f0;
  padding: 12px;
  border-radius: 8px;
  overflow-x: auto;
  font-size: 12px;
  margin: 8px 0;
}
.msg-content :deep(code) {
  background: rgba(0, 0, 0, 0.06);
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 12px;
}
.chat-msg.assistant .msg-content :deep(code) {
  background: rgba(0, 0, 0, 0.08);
}
.msg-content :deep(pre code) {
  background: none;
  padding: 0;
}

/* ── Loading indicator ── */
.chat-loading {
  padding: 10px 14px;
  font-size: var(--text-sm, 0.875rem);
  color: var(--color-text-muted, #94a3b8);
  font-style: italic;
}

/* ── Input area ── */
.chat-input-area {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--color-border, #e2e8f0);
  flex-shrink: 0;
}
.chat-input {
  flex: 1;
  border: 1px solid var(--color-border, #e2e8f0);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: var(--text-sm, 0.875rem);
  font-family: inherit;
  resize: none;
  outline: none;
  transition: border-color var(--duration-fast, 120ms);
  line-height: 1.5;
}
.chat-input:focus {
  border-color: var(--color-brand, #2563eb);
}
.chat-send-btn {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: none;
  background: var(--color-brand, #2563eb);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: opacity var(--duration-fast, 120ms);
  flex-shrink: 0;
}
.chat-send-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.chat-send-btn:not(:disabled):hover {
  opacity: 0.9;
}

/* ── Transition ── */
.chat-slide-enter-active,
.chat-slide-leave-active {
  transition: all var(--duration-slow, 300ms) var(--ease-out, ease-out);
}
.chat-slide-enter-from {
  opacity: 0;
  transform: translateY(16px) scale(0.96);
}
.chat-slide-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.96);
}
</style>
