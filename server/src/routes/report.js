const express = require("express");
const fs = require("fs");
const path = require("path");
const { auth, requirePermission, logAction } = require("../middleware/auth");
const Requirement = require("../models/Requirement");
const Customer = require("../models/Customer");
const Deployment = require("../models/Deployment");
const OpsCustomer = require("../models/OpsCustomer");
const logger = require("../logger");
const response = require("../utils/response");
const { knowledgeText } = require("../services/knowledgeService");
const { callLLM } = require("../services/llmService");
const { generateDocxReport } = require("../services/docxService");

const router = express.Router();

const templatePath = path.join(
  __dirname,
  "..",
  "..",
  "data",
  "report-template.md",
);
const templateText = fs.existsSync(templatePath)
  ? fs.readFileSync(templatePath, "utf-8")
  : "";

// Rate limit: 20 per user per day
const dailyLimits = new Map();
const reportCache = new Map();
const weeklyCache = new Map();
setInterval(() => dailyLimits.clear(), 24 * 60 * 60 * 1000);

function checkRateLimit(userId) {
  const today = new Date().toISOString().slice(0, 10);
  const key = `${userId}_${today}`;
  const count = dailyLimits.get(key) || 0;
  dailyLimits.set(key, count + 1);
  return count < 20;
}

// POST /api/report/generate — AI generate requirements report
router.post("/generate", auth, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return response.fail(res, "请选择需要生成报告的需求", 400);
    }

    // Rate limit check
    if (!checkRateLimit(req.userId)) {
      return res
        .status(429)
        .json({ message: "今日AI报告生成次数已用完（20次/天），请明天再试" });
    }

    const apiKey = process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        message: "LLM API Key 未配置，请联系管理员设置 LLM_API_KEY 环境变量",
      });
    }

    // Fetch selected requirements
    const items = await Requirement.find({ _id: { $in: ids }, deleted: false })
      .populate("assignee", "name")
      .lean();

    if (items.length === 0) {
      return response.fail(res, "未找到选中的需求", 404);
    }

    // Build rich user message from selected requirements
    const reqList = items
      .map((r, i) => {
        const parts = [
          `### 需求${i + 1}`,
          `- 标题: ${r.title}`,
          `- 所属系统: ${r.system}`,
          `- 客户名称: ${r.customer || "通用"}`,
          `- 优先级: ${r.priority}`,
          `- 提交人: ${r.submitter || "未知"}`,
          `- 跟进人: ${r.follower || "未知"}`,
          `- 提交日期: ${r.submitDate ? new Date(r.submitDate).toISOString().slice(0, 10) : "未填写"}`,
          `- 详细描述: ${r.description || "（无详细描述，请根据标题和系统上下文合理推断）"}`,
        ];
        if (r.flags?.includes("blocked")) parts.push("- 标记: 受阻");
        return parts.join("\n");
      })
      .join("\n\n");

    const systemPrompt = `You are a business requirements analyst for the InterAdmin platform, responsible for compiling informal requirements records into formal summary reports for technical departments.

## Domain Knowledge
${knowledgeText}

## Report Format Requirements
${templateText}

## Output Requirements
Each requirement must contain all of the following fields, with specific, professional, and actionable content (not generic):

{
  "number": "Requirement ID (format: REQ + 4-digit sequence, e.g. REQ1001)",
  "title": "Full requirement title (including subsystem name + feature module + optimization point, e.g. 'Batch Payment API Optimization v1.0', 15-30 characters)",
  "customer": "Full name of the enterprise customer proposing the requirement",
  "type": "Requirement type: Standard Product Optimization / Feature Optimization / Bug Fix / New Feature (determined from description)",
  "urgency": "Urgency: Critical (P0) / High (P1) / Normal (P2) (mapped from priority P0/P1/P2)",
  "background": "Requirement background (5-8 sentences, detailed description of: current issues, impact on customers, why change is needed, business scenarios involved, customer pain points, consequences of not changing)",
  "content": "需求内容（列出3-6项具体的改进措施，每项以'（一）（二）（三）…'开头，描述具体的功能变更、界面调整、逻辑优化）",
  "flow": "业务说明（用箭头→描述优化前后的业务流程变化，如'优化前：A → B → C → D；优化后：A → C → D'）",
  "impact": "接口影响/影响范围（说明涉及的前端页面、后端接口、数据库变更、是否需要第三方配合）",
  "acceptance": "验收标准（列出3-5条可量化的验收条件，每条以'1. 2. 3.'开头，包含具体的数值、状态、行为描述）"
}

## 重要原则
- 每条需求的background至少5句话，要像正式报送文档一样专业
- content中的每项改进措施要具体，不能只说"优化XX"而不说怎么优化
- 验收标准必须可量化，避免"体验良好""功能正常"等模糊表述
- 用词正式、专业，符合银行内部报送文档风格
- 客户名称、系统名称必须与输入数据保持一致

只返回JSON数组，不要其他内容。`;

    // Call LLM via shared service
    let data;
    try {
      data = await callLLM([
        { role: "system", content: systemPrompt },
        { role: "user", content: `请整理以下需求：\n\n${reqList}` },
      ]);
    } catch (e) {
      logger.error("LLM API error", { error: e.message });
      return response.fail(res, "AI服务调用失败，请稍后重试", 502);
    }
    const content = data.choices?.[0]?.message?.content || "";

    // Parse JSON from response
    let requirements;
    try {
      requirements = JSON.parse(content);
    } catch {
      const match = content.match(/\[[\s\S]*\]/);
      if (match) {
        try {
          requirements = JSON.parse(match[0]);
        } catch {
          requirements = [];
        }
      } else {
        requirements = [];
      }
    }

    if (!Array.isArray(requirements) || requirements.length === 0) {
      return res
        .status(500)
        .json({ message: "AI未能生成有效需求，请调整需求内容后重试" });
    }

    reportCache.set(req.userId, { requirements, items });
    await logAction(
      req.userId,
      "report",
      "generate",
      `AI生成报告，${items.length}条需求 → ${requirements.length}条结果`,
      req.ip,
    );

    response.success(res, {
      requirements,
      inputCount: items.length,
      outputCount: requirements.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    logger.error("Report generate error:", err.message);
    response.fail(res, "生成报告失败，请稍后重试");
  }
});

router.get("/download", auth, async (req, res) => {
  try {
    const cached = reportCache.get(req.userId);
    if (!cached) return response.fail(res, "没有可下载的报告，请先生成", 404);
    const { requirements, items } = cached;

    // Merge screenshots from original items into AI requirements by index
    const enriched = requirements.map((r, i) => ({
      ...r,
      screenshots: items[i]?.screenshots || [],
    }));

    const today = new Date().toISOString().slice(0, 10);
    const title = "InterAdmin Business Requirements Summary";
    const subtitle = `Report Date: ${today}  |  Total ${enriched.length} requirements  |  InterAdmin Platform`;

    const buffer = await generateDocxReport(enriched, title, subtitle);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(`Business_Requirements_Summary_${today}.docx`)}`,
    );
    res.send(buffer);
  } catch (err) {
    logger.error("DOCX generation error:", err.message);
    response.fail(res, "生成DOCX失败");
  }
});

// ==================== AI Weekly Report ====================

function markdownToHtml(md) {
  let html = (md || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  // Italic
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");
  // Headings
  html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>");
  html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>");
  // List items
  html = html.replace(/^- (.+)$/gm, "<li>$1</li>");
  // Wrap consecutive li in ul
  html = html.replace(/((?:<li>.*<\/li>\n?)+)/g, "<ul>$1</ul>");
  // Paragraphs
  html = html
    .split("\n\n")
    .map((block) => {
      block = block.trim();
      if (!block) return "";
      if (block.startsWith("<h") || block.startsWith("<ul")) return block;
      return "<p>" + block.replace(/\n/g, "<br>") + "</p>";
    })
    .join("\n");
  return html;
}

function buildFallbackMarkdown(raw) {
  const lines = [
    "## InterAdmin Weekly Report (" + raw.weekRange + ")",
    "",
    "### 本周概览",
    "本周新增客户 " +
      raw.newCustomers.length +
      " 个，跟进客户 " +
      raw.followedCustomers.length +
      " 个，新增需求 " +
      raw.newRequirements.length +
      " 个，需求状态变更 " +
      (raw.statusChanges || []).length +
      " 次，运维台账 " +
      raw.opsLedgerEntries.length +
      " 条，新部署 " +
      raw.newDeployments.length +
      " 个，上线 " +
      raw.liveDeployments.length +
      " 个。",
    "",
  ];
  if (raw.newCustomers.length > 0) {
    lines.push("### 营销动态");
    raw.newCustomers.forEach(function (c) {
      lines.push("- " + c.name + " (" + (c.stage || "未知") + ")");
    });
    lines.push("");
  }
  if (raw.followedCustomers.length > 0) {
    lines.push("### 客户跟进");
    raw.followedCustomers.forEach(function (c) {
      lines.push("- " + c.name + ": " + (c.latestSummary || "跟进中"));
    });
    lines.push("");
  }
  if (raw.newRequirements.length > 0) {
    lines.push("### 需求进展");
    raw.newRequirements.forEach(function (r) {
      lines.push("- " + r.title + " [" + r.priority + "] " + r.status);
    });
    lines.push("");
  }
  if ((raw.statusChanges || []).length > 0) {
    lines.push("### 需求变动");
    raw.statusChanges.forEach(function (sc) {
      lines.push("- " + sc.title + ": " + sc.from + " → " + sc.to);
    });
    lines.push("");
  }
  if (raw.opsLedgerEntries.length > 0) {
    lines.push("### 运维巡检");
    raw.opsLedgerEntries.forEach(function (l) {
      lines.push("- " + l.customerName + ": " + l.content);
    });
    lines.push("");
  }
  if (raw.liveDeployments.length > 0) {
    lines.push("### 部署上线");
    raw.liveDeployments.forEach(function (d) {
      lines.push("- " + d.customerName + " 已上线");
    });
    lines.push("");
  }
  return lines.join("\n");
}

// POST /api/report/weekly — generate AI weekly report
router.post(
  "/weekly",
  auth,
  requirePermission("report", "view"),
  async (req, res) => {
    try {
      const { startDate, endDate } = req.body;
      if (!startDate || !endDate) {
        return response.fail(res, "请提供起止日期", 400);
      }

      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);

      // 1. New customers this week
      const newCustomers = await Customer.find({
        createdAt: { $gte: start, $lte: end },
        deleted: false,
      }).lean();

      // 2. Customers with followups this week
      const followedCustomers = await Customer.find({
        "followUps.createdAt": { $gte: start, $lte: end },
        deleted: false,
      }).lean();

      // 3. New requirements this week
      const newRequirements = await Requirement.find({
        createdAt: { $gte: start, $lte: end },
        deleted: false,
      }).lean();

      // 4. Requirements with status changes this week
      const reqsWithStatusChanges = await Requirement.find({
        "statusHistory.changedAt": { $gte: start, $lte: end },
        deleted: false,
      }).lean();

      // 5. Ops ledger entries this week
      const opsWithLedgers = await OpsCustomer.find({
        "ledgers.createdAt": { $gte: start, $lte: end },
        deleted: false,
      }).lean();

      // 6. New deployments this week
      const newDeployments = await Deployment.find({
        createdAt: { $gte: start, $lte: end },
        deleted: false,
      }).lean();

      // 7. Deployments that went live this week
      const liveDeployments = await Deployment.find({
        status: "live",
        updatedAt: { $gte: start, $lte: end },
        deleted: false,
      }).lean();

      const rawData = {
        weekRange: startDate + " ~ " + endDate,
        newCustomers: newCustomers.map(function (c) {
          return {
            name: c.name,
            stage: c.stage,
            branch: c.branch || "",
            manager: c.manager || "",
          };
        }),
        followedCustomers: followedCustomers.map(function (c) {
          var weekFollowUps = (c.followUps || []).filter(function (f) {
            var d = f.createdAt ? new Date(f.createdAt) : null;
            return d && d >= start && d <= end;
          });
          return {
            name: c.name,
            stage: c.stage,
            followUpCount: weekFollowUps.length,
            latestSummary:
              weekFollowUps.length > 0
                ? weekFollowUps[weekFollowUps.length - 1].summary || ""
                : "",
          };
        }),
        newRequirements: newRequirements.map(function (r) {
          return {
            title: r.title,
            system: r.system,
            customer: r.customer,
            priority: r.priority,
            status: r.status,
          };
        }),
        statusChanges: reqsWithStatusChanges
          .map(function (r) {
            var weekChanges = (r.statusHistory || []).filter(function (h) {
              var d = h.changedAt ? new Date(h.changedAt) : null;
              return d && d >= start && d <= end;
            });
            return weekChanges.map(function (h) {
              return { title: r.title, from: h.from, to: h.to };
            });
          })
          .flat(),
        opsLedgerEntries: opsWithLedgers
          .map(function (c) {
            return (c.ledgers || [])
              .filter(function (l) {
                var d = l.createdAt ? new Date(l.createdAt) : null;
                return d && d >= start && d <= end;
              })
              .map(function (l) {
                return {
                  customerName: c.customerName,
                  content: l.content,
                  tags: l.tags || [],
                  createdByName: l.createdByName || "",
                };
              });
          })
          .flat(),
        newDeployments: newDeployments.map(function (d) {
          return {
            customerName: d.customerName,
            product: d.product || "",
            status: d.status,
          };
        }),
        liveDeployments: liveDeployments.map(function (d) {
          return {
            customerName: d.customerName,
            product: d.product || "",
          };
        }),
      };

      var hasData =
        rawData.newCustomers.length > 0 ||
        rawData.followedCustomers.length > 0 ||
        rawData.newRequirements.length > 0 ||
        rawData.statusChanges.length > 0 ||
        rawData.opsLedgerEntries.length > 0 ||
        rawData.newDeployments.length > 0 ||
        rawData.liveDeployments.length > 0;

      if (!hasData) {
        var emptyMd =
          "## InterAdmin Weekly Report (" +
          startDate +
          " ~ " +
          endDate +
          ")\n\n本周暂无数据。";
        var emptyHtml = markdownToHtml(emptyMd);
        return response.success(res, {
          markdown: emptyMd,
          html: emptyHtml,
          raw: rawData,
          empty: true,
        });
      }

      // Try AI generation
      var apiKey = process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY;
      if (!apiKey) {
        var fallMd = buildFallbackMarkdown(rawData);
        return response.success(res, {
          markdown: fallMd,
          html: markdownToHtml(fallMd),
          raw: rawData,
          empty: false,
          fallback: true,
        });
      }

      var userPrompt =
        "请根据以下本周工作数据生成周报：\n\n## 本周数据\n\n### 新客户 (" +
        rawData.newCustomers.length +
        "个)\n" +
        (rawData.newCustomers
          .map(function (c) {
            return (
              "- " +
              c.name +
              " (" +
              c.stage +
              ") " +
              (c.branch ? "支行:" + c.branch : "")
            );
          })
          .join("\n") || "无") +
        "\n\n### 客户跟进 (" +
        rawData.followedCustomers.length +
        "个客户有跟进)\n" +
        (rawData.followedCustomers
          .map(function (c) {
            return "- " + c.name + ": " + c.latestSummary;
          })
          .join("\n") || "无") +
        "\n\n### 新需求 (" +
        rawData.newRequirements.length +
        "个)\n" +
        (rawData.newRequirements
          .map(function (r) {
            return (
              "- " +
              r.title +
              " [" +
              r.system +
              "] " +
              r.priority +
              " " +
              r.status
            );
          })
          .join("\n") || "无") +
        "\n\n### 需求状态变更 (" +
        rawData.statusChanges.length +
        "次)\n" +
        (rawData.statusChanges
          .map(function (sc) {
            return "- " + sc.title + ": " + sc.from + " → " + sc.to;
          })
          .join("\n") || "无") +
        "\n\n### 运维台账 (" +
        rawData.opsLedgerEntries.length +
        "条)\n" +
        (rawData.opsLedgerEntries
          .map(function (l) {
            return (
              "- " +
              l.customerName +
              ": " +
              l.content +
              " (" +
              l.createdByName +
              ")"
            );
          })
          .join("\n") || "无") +
        "\n\n### 新部署 (" +
        rawData.newDeployments.length +
        "个)\n" +
        (rawData.newDeployments
          .map(function (d) {
            return (
              "- " +
              d.customerName +
              " " +
              (d.product ? "产品:" + d.product : "") +
              " 状态:" +
              d.status
            );
          })
          .join("\n") || "无") +
        "\n\n### 上线客户 (" +
        rawData.liveDeployments.length +
        "个)\n" +
        (rawData.liveDeployments
          .map(function (d) {
            return (
              "- " +
              d.customerName +
              " " +
              (d.product ? "产品:" + d.product : "")
            );
          })
          .join("\n") || "无");

      var systemPrompt =
        "You are a weekly report writer for the InterAdmin platform. Please generate a professional weekly report based on this week's work data.\n\n## Domain Knowledge\n" +
        knowledgeText +
        "\n\n## Report Format\n1. Title: InterAdmin Weekly Report (YYYY-MM-DD ~ YYYY-MM-DD)\n2. Use Markdown format with the following sections:\n   - Weekly Overview (3-5 sentences summarizing the week)\n   - Sales & Marketing (customer outreach, follow-ups)\n   - Requirements Progress (new requirements, submissions)\n   - Requirements Changes (status transitions, focus on P0/P1 progress)\n   - Operations & Maintenance (inspected customers, main work)\n   - Deployments (new deployments, go-live customers)\n   - Issues & Risks (encountered problems, items needing attention)\n   - Next Week Plan (reasonable suggestions based on this week)\n\n## Writing Guidelines\n- Professional and formal tone\n- Use specific data, cite actual numbers\n- Keep customer names as-is\n- Highlight key progress and issues requiring attention\n- Avoid generic statements, each section at least 2-3 sentences";

      var markdown = "";
      try {
        var llmData = await callLLM(
          [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          { timeout: 300000 },
        );
        markdown = llmData.choices?.[0]?.message?.content || "";
      } catch (_) {
        // LLM call failed — will fall back to template
      }

      if (!markdown || markdown.trim().length === 0) {
        markdown = buildFallbackMarkdown(rawData);
      }

      var html = markdownToHtml(markdown);
      weeklyCache.set(req.userId, {
        markdown: markdown,
        html: html,
        startDate: startDate,
        endDate: endDate,
      });

      await logAction(
        req.userId,
        "report",
        "weekly",
        "生成周报 " + startDate + "~" + endDate,
        req.ip,
      );

      response.success(res, {
        markdown: markdown,
        html: html,
        raw: rawData,
        empty: false,
      });
    } catch (err) {
      logger.error("Weekly report error:", err.message);
      response.fail(res, "生成周报失败，请稍后重试");
    }
  },
);

// GET /api/report/weekly/download — download generated weekly report
router.get(
  "/weekly/download",
  auth,
  requirePermission("report", "view"),
  function (req, res) {
    var cached = weeklyCache.get(req.userId);
    if (!cached) return response.fail(res, "没有可下载的周报，请先生成", 404);

    var fullHtml =
      '<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:210mm 297mm;margin:20mm 18mm}body{font-family:SimSun;font-size:11pt;color:#1a1a2e;line-height:1.8}h1{text-align:center;font-size:18pt;color:#1a3d7c;margin-bottom:4pt}h2{font-size:14pt;color:#1a3d7c;margin-top:16pt;margin-bottom:8pt;padding-bottom:4pt;border-bottom:1px solid #e5e7eb}h3{font-size:12pt;color:#555;margin-bottom:4pt}ul{margin:8pt 0;padding-left:24pt}li{margin:2pt 0}p{margin:6pt 0;text-indent:0}strong{color:#1a3d7c}.footer{margin-top:24pt;padding-top:8pt;border-top:1px solid #ccc;font-size:9pt;color:#888;text-align:center}</style></head><body>' +
      cached.html +
      '<p class="footer">InterAdmin Platform | Generated: ' +
      new Date().toISOString().slice(0, 10) +
      "</p></body></html>";

    var fn = encodeURIComponent("InterAdmin_Weekly_Report_" + cached.startDate + ".doc");
    res.setHeader("Content-Type", "application/msword; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename*=UTF-8''" + fn);
    res.send(Buffer.from("﻿" + fullHtml, "utf-8"));
  },
);

module.exports = router;
