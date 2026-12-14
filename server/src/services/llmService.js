/**
 * LLM service — unified API calls to DeepSeek (or compatible).
 */
const logger = require("../logger");

const DEFAULT_URL = "https://api.deepseek.com/v1/chat/completions";
const DEFAULT_MODEL = "deepseek-chat";

function getApiKey() {
  return process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY;
}

function getApiUrl() {
  return process.env.LLM_API_URL || DEFAULT_URL;
}

function getModel() {
  return process.env.LLM_MODEL || DEFAULT_MODEL;
}

/**
 * Non-streaming LLM call. Returns parsed JSON response body.
 */
async function callLLM(messages, opts = {}) {
  const apiKey = opts.apiKey || getApiKey();
  if (!apiKey) throw new Error("LLM_API_KEY not configured");

  const url = opts.url || getApiUrl();
  const timeout = opts.timeout || 120000;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + apiKey,
    },
    body: JSON.stringify({
      model: opts.model || getModel(),
      messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens || 8192,
    }),
    signal: AbortSignal.timeout(timeout),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error("LLM API error " + res.status + ": " + text.slice(0, 200));
  }

  return res.json();
}

/**
 * Streaming LLM call via SSE. Sets SSE headers on `res` and writes tokens.
 * Returns the full accumulated reply text.
 */
async function streamLLM(messages, res, opts = {}) {
  const apiKey = opts.apiKey || getApiKey();
  if (!apiKey) throw new Error("LLM_API_KEY not configured");

  const url = opts.url || getApiUrl();
  const timeout = opts.timeout || 60000;

  const fetchRes = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + apiKey,
    },
    body: JSON.stringify({
      model: opts.model || getModel(),
      messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens || 4096,
      stream: true,
    }),
    signal: AbortSignal.timeout(timeout),
  });

  if (!fetchRes.ok) {
    const text = await fetchRes.text().catch(() => "");
    const masked = String(text).replace(/sk-[A-Za-z0-9_-]{6,}/g, "sk-****");
    const reason = `LLM API error ${fetchRes.status}: ${masked.slice(0, 200)}`;
    logger.error("LLM stream error", { status: fetchRes.status, reason });
    // 抛出带原因的错误，便于上层把失败原因反馈给用户（而不是静默降级）
    throw new Error(reason);
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  let fullReply = "";
  const reader = fetchRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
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
            const token = parsed.choices?.[0]?.delta?.content || parsed.c || "";
            if (token) {
              fullReply += token;
              res.write("data: " + JSON.stringify({ c: token }) + "\n\n");
            }
          } catch (_) {
            // skip unparseable SSE chunks
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  // 可选：在结束前追加一段内容（如联网参考来源），保证前端能收到
  if (opts.suffix) {
    fullReply += opts.suffix;
    res.write("data: " + JSON.stringify({ c: opts.suffix }) + "\n\n");
  }

  res.write("data: [DONE]\n\n");
  res.end();
  return fullReply;
}

module.exports = { callLLM, streamLLM, getApiKey };
