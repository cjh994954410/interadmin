const express = require("express");
const { auth } = require("../middleware/auth");
const logger = require("../logger");
const response = require("../utils/response");
const { knowledgeText } = require("../services/knowledgeService");
const { streamLLM } = require("../services/llmService");

const router = express.Router();

// In-memory session store — each user has their own conversation history
const sessions = new Map();
const MAX_HISTORY = 20;

const SYSTEM_PROMPT =
  "You are an AI assistant for the InterAdmin internal management system.\n\n## Domain Knowledge\n" +
  knowledgeText +
  "\n\n## Guidelines\n- Answer based on knowledge base, do not fabricate\n- Be concise and professional, use lists and tables where appropriate\n- Reference API endpoints and error codes accurately\n- Respond in Chinese";

// POST /api/chat — streaming AI Q&A
router.post("/", auth, async (req, res) => {
  try {
    const message = (req.body.message || "").trim();
    if (!message) return response.fail(res, "请输入问题", 400);

    let history = sessions.get(req.userId) || [];
    if (history.length > MAX_HISTORY * 2)
      history = history.slice(-MAX_HISTORY * 2);
    history.push({ role: "user", content: message });

    const messages = [{ role: "system", content: SYSTEM_PROMPT }, ...history];
    const fullReply = await streamLLM(messages, res, {
      maxTokens: 4096,
      timeout: 60000,
    });

    if (fullReply === null) {
      return response.fail(res, "AI 服务暂时不可用", 502);
    }

    history.push({ role: "assistant", content: fullReply });
    sessions.set(req.userId, history);
  } catch (err) {
    logger.error("Chat error:", err.message);
    if (!res.headersSent) {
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
