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
  needsWebSearch,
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
  "\n\n## Guidelines\n- 优先使用内部知识库回答；知识库未覆盖时可使用「联网参考资料」\n- 不要编造事实、地址、电话等具体信息\n- Be concise and professional, use lists and tables where appropriate\n- Reference API endpoints and error codes accurately\n- Respond in Chinese";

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
      "\n\n## 联网参考资料（Bing 搜索结果，可能过时或不准确）\n" +
      opts.webContext +
      "\n\n回答要求：若内部知识库没有覆盖该问题，请使用上面参考资料作答，并在答案中注明信息来源；" +
      "资料不足以回答时，直接说明无法确认，不要编造。";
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

  // 联网检索（开关开启且问题需要时）
  let webResults = [];
  if (aiConfig.webSearch && needsWebSearch(message)) {
    webResults = await searchWeb(message, { limit: 5 });
    logger.info("Web search", {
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
      maxTokens: 4096,
      timeout: 90000,
      // 末尾追加参考来源链接，避免模型漏引
      suffix: formatSources(webResults),
    };

    // 网络抖动/超时/5xx 重试一次；密钥/余额类 4xx 不重试
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const fullReply = await streamLLM(messages, res, llmOpts);
        if (fullReply !== null) return fullReply;
        failureReason = "大模型返回异常（空响应）";
        break;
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
  }

  // 有联网结果时优先展示网络信息，否则用知识库检索
  const localAnswer = webResults.length
    ? formatWebOnlyAnswer(webResults, { failureReason })
    : await buildLocalAnswer(message, { failureReason });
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
