/**
 * 本地知识库问答（AI 降级方案）。
 *
 * 当未配置 LLM_API_KEY、或外部 AI 调用失败时，用内部知识库检索给出可用答案，
 * 而不是直接报错。
 */
const ManualSection = require("../models/ManualSection");
const { isTimeQuestion, buildTimeAnswer } = require("../utils/timeInfo");

const MAX_TERMS = 24;
const MAX_RESULTS = 8;

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 从提问中提取检索词：整句 + 按分隔符切分 + 中文 2/3 字滑窗。
 * @param {string} message
 * @returns {string[]}
 */
function extractTerms(message) {
  const text = String(message || "").trim().toLowerCase();
  if (!text) return [];
  const terms = new Set();
  if (text.length <= 20) terms.add(text);

  text
    .split(/[\s,，。、？?！!；;：:（）()【】\[\]"'“”]+/)
    .filter((w) => w.length >= 2)
    .forEach((w) => terms.add(w));

  // 中文滑窗：优先取 4 字术语（如「申请条件」），再取 3/2 字片段
  const cjkRuns = text.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  for (const run of cjkRuns) {
    for (const size of [4, 3, 2]) {
      for (let i = 0; i + size <= run.length; i++) {
        terms.add(run.slice(i, i + size));
      }
    }
  }
  return [...terms].filter(Boolean).slice(0, MAX_TERMS);
}

/**
 * 检索知识库文档，并按相关性排序（标题命中权重远高于正文）。
 * 返回完整正文（content），不做截断，保证检索内容完整。
 * @param {string[]} terms
 * @returns {Promise<Array<{title:string,category:string,type:string,content:string,score:number}>>}
 */
async function searchKnowledge(terms) {
  if (!terms.length) return [];
  const or = [];
  for (const term of terms) {
    const re = new RegExp(escapeRegex(term), "i");
    or.push({ title: re }, { content: re });
  }
  const docs = await ManualSection.find({ deleted: { $ne: true }, $or: or })
    .limit(60)
    .lean();

  const scored = docs
    .map((doc) => {
      const title = String(doc.title || "");
      const content = String(doc.content || "");
      let score = 0;
      for (const term of terms) {
        const re = new RegExp(escapeRegex(term), "i");
        if (re.test(title)) score += 6; // 标题命中
        else if (re.test(content)) score += 1; // 正文命中
      }
      return { doc, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const ta = a.doc.type === "knowledge" ? 0 : 1;
      const tb = b.doc.type === "knowledge" ? 0 : 1;
      if (ta !== tb) return ta - tb;
      return String(a.doc.title).localeCompare(String(b.doc.title));
    });

  // 过滤边缘命中：只保留与最高分差距不过大的结果，避免答非所问
  const topScore = scored.length ? scored[0].score : 0;
  const cutoff = Math.max(2, Math.round(topScore * 0.4));
  const picked = scored.filter((x) => x.score >= cutoff).slice(0, MAX_RESULTS);

  return picked.map(({ doc, score }) => ({
    title: doc.title,
    category: doc.category,
    type: doc.type,
    content: String(doc.content || ""),
    score,
  }));
}

/**
 * 把检索结果格式化为 Markdown 回答（完整正文，不截断、不加省略号）。
 * @param {Array<{title:string,category?:string,type?:string,content?:string}>} results
 * @param {{ footer?: string }} [options] 底部说明文案（区分「未配置」与「调用失败」）
 * @returns {string}
 */
function formatResults(results, options = {}) {
  const list = Array.isArray(results) ? results : [];
  if (!list.length) return "";

  const lines = [
    `已在内部知识库中找到 ${list.length} 条相关内容：`,
    "",
  ];
  list.forEach((r, i) => {
    const kind = r.type === "knowledge" ? "业务知识库" : "部署使用手册";
    lines.push(`## ${i + 1}. ${r.title}`);
    lines.push("");
    lines.push(`**所属模块**：${kind}　**分类**：${r.category || "未分类"}`);
    lines.push("");
    lines.push(r.content && r.content.trim() ? r.content.trim() : "（该章节暂无内容）");
    lines.push("");
    lines.push("---");
    lines.push("");
  });

  // 底部说明必须与真实原因一致，避免"明明是调用失败却说没配置"
  const footer =
    options.footer !== undefined
      ? options.footer
      : "> 当前为本地知识库检索结果（未启用 AI 归纳）。";
  if (footer) lines.push(footer);
  return lines.join("\n");
}

/**
 * 组织降级回答（Markdown）。
 * @param {string} message
 * @param {{ failureReason?: string, llmConfigured?: boolean }} [options]
 *        failureReason：大模型失败原因；llmConfigured：是否已配置密钥（用于准确措辞）
 * @returns {Promise<string>}
 */
async function buildLocalAnswer(message, options = {}) {
  const failureNote = options.failureReason
    ? `> ⚠️ 大模型调用失败：${String(options.failureReason).slice(0, 240)}\n> 已自动回退到本地知识库检索。`
    : null;

  // 底部文案必须与实际原因一致
  const footer = options.failureReason
    ? "> 以上为回退后的本地知识库检索结果（大模型调用失败）。"
    : "> 当前未启用大模型（模式为「本地知识库」或未配置密钥），以上为本地知识库检索结果；切换到大模型后可获得 AI 归纳回答。";

  // 时间类问题（今天几号/周几/现在几点）直接按服务器时间回答，
  // 无需检索知识库——否则必然"查不到"。
  if (isTimeQuestion(message)) {
    const timeAnswer = buildTimeAnswer();
    return failureNote ? `${timeAnswer}\n\n${failureNote}` : timeAnswer;
  }

  let results = [];
  try {
    results = await searchKnowledge(extractTerms(message));
  } catch (_) {
    results = [];
  }

  if (!results.length) {
    // 完整回显提问，不截断、不加省略号
    const lines = [
      `未在内部知识库中找到与「${String(message || "").trim()}」相关的内容。`,
      "",
      "可以换个说法再试，例如：",
      "- 车贷的申请条件是什么",
      "- 对公结算账户怎么开户",
      "- 房贷最长能贷多少年",
      "",
    ];
    if (failureNote) lines.push(failureNote);
    else lines.push(footer);
    return lines.join("\n");
  }

  const answer = formatResults(results, { footer });
  return failureNote ? `${failureNote}\n\n${answer}` : answer;
}

/**
 * 以 SSE 形式把纯文本分片写给前端（与 LLM 流式协议一致）。
 * @param {import("express").Response} res
 * @param {string} text
 */
function streamText(res, text) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const CHUNK = 24;
  for (let i = 0; i < text.length; i += CHUNK) {
    res.write("data: " + JSON.stringify({ c: text.slice(i, i + CHUNK) }) + "\n\n");
  }
  res.write("data: [DONE]\n\n");
  res.end();
}

module.exports = {
  extractTerms,
  formatResults,
  searchKnowledge,
  buildLocalAnswer,
  streamText,
};
