const express = require("express");
const { auth } = require("../middleware/auth");
const logger = require("../logger");
const response = require("../utils/response");
const { knowledgeText } = require("../services/knowledgeService");
const { streamLLM } = require("../services/llmService");
const { getAiConfig } = require("../services/aiConfigService");
const { buildLocalAnswer, streamText } = require("../services/localAnswerService");
const { formatNow } = require("../utils/timeInfo");
const {
  searchWeb,
  formatSearchContext,
  formatSources,
  formatWebOnlyAnswer,
} = require("../services/webSearchService");

const router = express.Router();

// In-memory session store — each user has their own conversation history
const sessions = new Map();
const MAX_HISTORY = 20;

const SYSTEM_PROMPT_BASE =
  "You are an AI assistant for the InterAdmin internal management system.\n\n## Domain Knowledge\n" +
  knowledgeText +
  "\n\n## Guidelines\n- 外部事实以「联网参考资料」为准并注明来源；资料不足时可用通用知识补充，但必须标注「未经联网核实」\n" +
  "- **不要以「无法确认」作为主要回答**：先给出你能提供的信息（区间、量级、常见做法、判断依据、查询渠道），再说明不确定的地方\n" +
  "- 具体数字可以给区间或量级估计，但要标明是估计值\n" +
  "- 只有在完全无从下手时才说无法确认，且必须同时给出可执行的下一步建议\n" +
  "- Be concise and professional, use lists and tables where appropriate\n- Reference API endpoints and error codes accurately\n- Respond in Chinese";

/**
 * 每次请求动态构造系统提示词：注入服务器当前时间与联网参考资料。
 * @param {{webContext?: string}} [opts]
 */
function buildSystemPrompt(opts = {}) {
  let prompt =
    SYSTEM_PROMPT_BASE +
    "\n\n## 当前时间\n" +
    `服务器当前时间：${formatNow()}（时区 Asia/Shanghai）。` +
    "\n用户询问「今天/现在/日期/周几」时，以上述时间为准，不要猜测。";

  if (opts.webContext) {
    prompt +=
      "\n\n## 联网参考资料（实时搜索结果，可能过时或不准确）\n" +
      opts.webContext +
      "\n\n回答要求：\n" +
      "1. 凡涉及外部事实（地址、电话、人事、价格、政策等），优先依据上面参考资料作答，并注明来源；\n" +
      "2. 若资料只覆盖了一部分，先用资料回答能确认的部分，再用你的通用知识补充完整，并标注「以下为通用知识补充，未经联网核实」；\n" +
      "3. 若资料之间不一致，如实指出差异；\n" +
      "4. 只有在确实无从判断时才说无法确认，不要因为资料不完整就直接拒答。";
  } else {
    prompt +=
      "\n\n## 联网资料缺失\n" +
      "本次未检索到可用的联网参考资料。请仍然基于你的通用知识正面回答用户问题：" +
      "能给出区间/量级/常见做法/判断依据的就先说这些，并在开头用一句话标注" +
      "「（以下内容基于模型通用知识，未经联网核实，仅供参考）」；" +
      "随后再说明哪些部分需要用户自行核实以及核实渠道。" +
      "禁止仅以「无法确认」「无法给出」作为整个回答。";
  }
  return prompt;
}

/**
 * 生成回答：
 * 1. 需要联网的问题（地址/网点/电话等）先检索网络，作为参考资料注入提示词；
 * 2. 模式为「大模型」且配置了密钥 → 走大模型流式，并在末尾附参考来源；
 * 3. 本地模式、未配置密钥或调用失败 → 用联网结果或本地知识库兜底。
 * 返回完整回答文本；无法回答时返回 null。
 */
async function generateReply(message, history, res) {
  const aiConfig = await getAiConfig();
  const useLLM = aiConfig.mode === "llm" && !!aiConfig.apiKey;

  // 联网检索：只有「大模型」模式才联网（始终）；
  // 「本地知识库」模式只查本地库，不联网。
  let webResults = [];
  if (useLLM) {
    webResults = await searchWeb(message, { limit: 5 });
    logger.info("Web search", {
      mode: aiConfig.mode,
      query: message.slice(0, 60),
      results: webResults.length,
    });
  }
  const webContext = formatSearchContext(webResults);

  let failureReason = null;

  if (useLLM) {
    const messages = [
      { role: "system", content: buildSystemPrompt({ webContext }) },
      ...history,
    ];
    const llmOpts = {
      apiKey: aiConfig.apiKey,
      url: aiConfig.apiUrl,
      model: aiConfig.model,
      // 推理模型（deepseek-v4-pro）的思考过程也消耗 token，预留足够额度
      maxTokens: 8192,
      timeout: 90000,
      // 推理模型（deepseek-v4-pro）思考会消耗大量 token 与时间：
      // 实测思考开→27~55s，关闭→5~10s 且正文质量相当，故默认关闭。
      reasoningEffort: "none",
      // 末尾追加参考来源链接，避免模型漏引
      suffix: formatSources(webResults),
    };

    // 网络抖动/超时/5xx/空响应重试一次；密钥/余额类 4xx 不重试
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const fullReply = await streamLLM(messages, res, llmOpts);
        if (fullReply !== null) return fullReply;
        // 空响应（推理吃光 token）→ 提额度后再试一次
        failureReason = "大模型返回空内容（推理占用 token 过多）";
        const canRetry = !res.headersSent && attempt < maxAttempts;
        logger.warn("LLM 空响应", { attempt, willRetry: canRetry });
        if (!canRetry) break;
        llmOpts.maxTokens = 16384;
        await new Promise((r) => setTimeout(r, 500));
        continue;
      } catch (err) {
        failureReason = err.message || "大模型调用失败";
        const status = (/LLM API error (\d{3})/.exec(failureReason) || [])[1];
        const retriable =
          !status || status === "429" || Number(status) >= 500;
        const canRetry =
          !res.headersSent && retriable && attempt < maxAttempts;
        logger.warn("LLM 调用失败", {
          error: failureReason.slice(0, 200),
          attempt,
          willRetry: canRetry,
        });
        if (!canRetry) break;
        await new Promise((r) => setTimeout(r, 800));
      }
    }
    // 已经开始向前端流式输出时无法回退
    if (res.headersSent) return null;

    // 大模型失败：大模型模式不再回退本地知识库，
    // 有联网结果就展示联网结果，否则明确报错。
    const fallback =
      webResults.length > 0
        ? formatWebOnlyAnswer(webResults, { failureReason })
        : [
            `> ⚠️ 大模型调用失败：${String(failureReason || "未知错误").slice(0, 240)}`,
            "",
            "当前为「大模型」模式（始终联网查询），本次也未获取到联网检索结果。",
            "请稍后重试；如需使用内部知识库回答，可临时切换为「本地知识库」模式。",
          ].join("\n");
    streamText(res, fallback);
    return fallback;
  }

  // 本地模式：联网结果优先，否则走本地知识库检索
  const localAnswer = webResults.length
    ? formatWebOnlyAnswer(webResults)
    : await buildLocalAnswer(message, { llmConfigured: false });
  streamText(res, localAnswer);
  return localAnswer;
}

// POST /api/chat — streaming AI Q&A
router.post("/", auth, async (req, res) => {
  const message = (req.body.message || "").trim();
  if (!message) return response.fail(res, "请输入问题", 400);

  try {
    let history = sessions.get(req.userId) || [];
    if (history.length > MAX_HISTORY * 2)
      history = history.slice(-MAX_HISTORY * 2);
    history.push({ role: "user", content: message });

    const fullReply = await generateReply(message, history, res);

    if (fullReply === null) {
      if (!res.headersSent) return response.fail(res, "AI 服务暂时不可用", 502);
      return res.end();
    }

    history.push({ role: "assistant", content: fullReply });
    sessions.set(req.userId, history);
  } catch (err) {
    logger.error("Chat error:", err.message);
    if (!res.headersSent) {
      // 最后的兜底：仍尽量给用户一个本地检索结果
      try {
        const fallback = await buildLocalAnswer(message);
        streamText(res, fallback);
        return;
      } catch (_) {
        /* 忽略，走通用错误响应 */
      }
      response.fail(res, "对话失败");
    } else {
      res.end();
    }
  }
});

// POST /api/chat/clear
router.post("/clear", auth, (req, res) => {
  sessions.delete(req.userId);
  response.success(res, { message: "对话已清除" });
});

module.exports = router;
