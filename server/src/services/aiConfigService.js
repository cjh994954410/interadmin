/**
 * AI 助手配置服务。
 *
 * 配置优先级：数据库（SystemConfig）> 环境变量 > 默认值。
 * 允许前端在「系统管理 → AI 助手」中切换模式并维护密钥/地址/模型。
 */
const SystemConfig = require("../models/SystemConfig");

const AI_DEFAULTS = {
  mode: "local",
  apiUrl: "https://api.deepseek.com/v1/chat/completions",
  model: "deepseek-chat",
};

const MODES = ["local", "llm"];

/**
 * 密钥半掩码展示：保留前 6 位与后 4 位，中间用 **** 代替。
 * @param {unknown} key
 * @returns {string}
 */
function maskApiKey(key) {
  const s = String(key || "").trim();
  if (!s) return "";
  if (s.length <= 10) return "****";
  return s.slice(0, 6) + "****" + s.slice(-4);
}

/**
 * 规范化 API 地址：允许只填域名或 base url，自动补齐标准接口路径。
 * 例：
 *   https://api.deepseek.com                → https://api.deepseek.com/v1/chat/completions
 *   https://api.deepseek.com/v1             → https://api.deepseek.com/v1/chat/completions
 *   https://api.deepseek.com/chat/completions → 原样保留
 * @param {unknown} url
 * @returns {string}
 */
function normalizeApiUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return AI_DEFAULTS.apiUrl;
  // 去掉末尾斜杠
  const trimmed = raw.replace(/\/+$/, "");
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  if (/\/v1$/i.test(trimmed)) return trimmed + "/chat/completions";
  // 仅域名或其它 base：补 /v1/chat/completions
  return trimmed + "/v1/chat/completions";
}

/**
 * 归一化运行配置（纯函数，便于单测）。
 * @param {Record<string, unknown>} dbValues 数据库中的配置
 * @param {Record<string, unknown>} env 环境变量
 * @returns {{ mode: string, apiKey: string, apiUrl: string, model: string }}
 */
function normalizeAiConfig(dbValues = {}, env = {}) {
  const db = dbValues || {};
  const e = env || {};
  const mode = MODES.includes(db.aiMode) ? db.aiMode : "local";
  return {
    mode,
    apiKey: String(
      db.llmApiKey || e.LLM_API_KEY || e.DEEPSEEK_API_KEY || "",
    ),
    apiUrl: normalizeApiUrl(db.llmApiUrl || e.LLM_API_URL || AI_DEFAULTS.apiUrl),
    model: String(db.llmModel || e.LLM_MODEL || AI_DEFAULTS.model),
    // 是否允许联网查询（默认开启；显式配置为 off 时关闭）
    webSearch: String(db.aiWebSearch || "on") !== "off",
  };
}

async function _readDb() {
  const records = await SystemConfig.find({
    key: { $in: ["aiMode", "llmApiKey", "llmApiUrl", "llmModel", "aiWebSearch"] },
  }).lean();
  const map = {};
  records.forEach((r) => {
    map[r.key] = r.value;
  });
  return {
    aiMode: map.aiMode,
    llmApiKey: map.llmApiKey,
    llmApiUrl: map.llmApiUrl,
    llmModel: map.llmModel,
    aiWebSearch: map.aiWebSearch,
  };
}

/**
 * 读取当前运行配置。
 * @returns {Promise<{ mode: string, apiKey: string, apiUrl: string, model: string }>}
 */
async function getAiConfig() {
  let db = {};
  try {
    db = await _readDb();
  } catch (_) {
    db = {};
  }
  return normalizeAiConfig(db, process.env);
}

/**
 * 保存 AI 配置。apiKey 为空字符串表示「不修改」。
 * @param {{ mode?: string, apiUrl?: string, model?: string, apiKey?: string }} payload
 */
async function saveAiConfig(payload = {}) {
  const sets = [];
  if (MODES.includes(payload.mode)) {
    sets.push({ key: "aiMode", value: payload.mode, description: "AI 助手模式" });
  }
  if (typeof payload.apiUrl === "string" && payload.apiUrl.trim()) {
    sets.push({ key: "llmApiUrl", value: payload.apiUrl.trim(), description: "LLM API 地址" });
  }
  if (typeof payload.model === "string" && payload.model.trim()) {
    sets.push({ key: "llmModel", value: payload.model.trim(), description: "LLM 模型名称" });
  }
  if (typeof payload.apiKey === "string" && payload.apiKey.trim()) {
    sets.push({ key: "llmApiKey", value: payload.apiKey.trim(), description: "LLM API 密钥" });
  }
  if (typeof payload.webSearch === "boolean") {
    sets.push({
      key: "aiWebSearch",
      value: payload.webSearch ? "on" : "off",
      description: "AI 联网查询开关",
    });
  }
  for (const s of sets) {
    await SystemConfig.findOneAndUpdate(
      { key: s.key },
      { value: s.value, description: s.description },
      { upsert: true },
    );
  }
  return sets.map((s) => s.key);
}

module.exports = {
  AI_DEFAULTS,
  MODES,
  maskApiKey,
  normalizeApiUrl,
  normalizeAiConfig,
  getAiConfig,
  saveAiConfig,
};
