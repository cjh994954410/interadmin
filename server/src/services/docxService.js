/**
 * DOCX report generation — GB/T 9704 government document formatting.
 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  PageBreak,
  Table,
  TableRow,
  TableCell,
  WidthType,
  NumberFormat,
} = require("docx");

const UPLOADS_DIR = path.join(__dirname, "..", "..", "uploads");

// ── GB/T 9704 page margins (twips) ──
// top:3.7cm bottom:3.5cm left:2.8cm right:2.6cm → 1cm=567twips
const MARGINS = { top: 2098, bottom: 1985, left: 1588, right: 1474 };

// ── Font sizes (half-points) ──
const FONT = {
  title: 36, // 二号 (18pt = 36 half-pt)
  heading1: 32, // 三号 (16pt)
  heading2: 32, // 三号楷体
  body: 32, // 三号仿宋 (16pt = 32 half-pt)
  meta: 24, // 小四 (12pt)
};

/**
 * Fetch image from URL or local path → Buffer for ImageRun.
 */
async function fetchImageBuffer(url) {
  // Local file
  if (url.startsWith("/uploads/")) {
    const filePath = path.join(__dirname, "..", "..", url);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }
    return null;
  }
  // Remote URL
  if (url.startsWith("http")) {
    return new Promise((resolve) => {
      const client = url.startsWith("https") ? https : http;
      client
        .get(url, (res) => {
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => resolve(Buffer.concat(chunks)));
        })
        .on("error", () => resolve(null));
    });
  }
  return null;
}

/**
 * Build a single requirement section with optional screenshots.
 */
async function buildRequirementSection(req, index) {
  const children = [];

  // ── Requirement heading ──
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `需求${index + 1}：${req.title}`,
          font: "SimHei",
          size: 28, // 小三号
          bold: true,
        }),
      ],
      spacing: { before: 400, after: 200 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 1, color: "1a3d7c" },
      },
    }),
  );

  // ── Meta line ──
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `编号：${req.number || "—"}`,
          font: "FangSong",
          size: FONT.meta,
          color: "555555",
        }),
        new TextRun({ text: "  |  ", font: "FangSong", size: FONT.meta }),
        new TextRun({
          text: `客户：${req.customer || "—"}`,
          font: "FangSong",
          size: FONT.meta,
          color: "555555",
        }),
        new TextRun({ text: "  |  ", font: "FangSong", size: FONT.meta }),
        new TextRun({
          text: `类型：${req.type || "—"}`,
          font: "FangSong",
          size: FONT.meta,
          color: "555555",
        }),
        new TextRun({ text: "  |  ", font: "FangSong", size: FONT.meta }),
        new TextRun({
          text: `紧急程度：${req.urgency || "—"}`,
          font: "FangSong",
          size: FONT.meta,
          color: req.urgency?.includes("P0") ? "dc2626" : "555555",
        }),
      ],
      spacing: { after: 200 },
    }),
  );

  // ── Field sections ──
  const fields = [
    { label: "一、需求背景", content: req.background },
    { label: "二、需求内容", content: req.content },
    { label: "三、业务说明", content: req.flow },
    { label: "四、影响范围", content: req.impact },
    { label: "五、验收标准", content: req.acceptance },
  ];

  for (const f of fields) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: f.label,
            font: "KaiTi",
            size: FONT.body,
            bold: true,
          }),
        ],
        spacing: { before: 200, after: 100 },
      }),
    );
    // Split content by newlines
    const lines = (f.content || "").split("\n").filter(Boolean);
    for (const line of lines) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: line, font: "FangSong", size: FONT.body }),
          ],
          indent: { firstLine: 480 }, // ~2 chars
          spacing: { after: 60 },
          alignment: AlignmentType.JUSTIFIED,
        }),
      );
    }
  }

  // ── Screenshots / Attachments ──
  if (req.screenshots && req.screenshots.length > 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: "六、附件",
            font: "KaiTi",
            size: FONT.body,
            bold: true,
          }),
        ],
        spacing: { before: 200, after: 100 },
      }),
    );

    for (let i = 0; i < req.screenshots.length; i++) {
      const url = req.screenshots[i];
      const buf = await fetchImageBuffer(url);
      if (buf) {
        // Get image dimensions from buffer
        try {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `附图${i + 1}：`,
                  font: "FangSong",
                  size: 24,
                }),
              ],
              spacing: { before: 120, after: 60 },
            }),
          );
          children.push(
            new Paragraph({
              children: [
                new ImageRun({
                  data: buf,
                  transformation: { width: 460, height: 345 },
                }),
              ],
              alignment: AlignmentType.CENTER,
            }),
          );
        } catch (_) {
          // Image cannot be embedded — add text link
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `附件${i + 1}：${url}`,
                  font: "FangSong",
                  size: 24,
                  color: "2563eb",
                }),
              ],
            }),
          );
        }
      }
    }
  }

  return children;
}

/**
 * Generate full DOCX report from AI-generated requirements.
 */
async function generateDocxReport(requirements, title, subtitle) {
  const sections = [];

  // ── Title page content ──
  sections.push(
    new Paragraph({ children: [], spacing: { before: 2000 } }), // top spacing
    new Paragraph({
      children: [
        new TextRun({
          text: title,
          font: "SimHei",
          size: FONT.title,
          bold: true,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: subtitle,
          font: "FangSong",
          size: FONT.meta,
          color: "888888",
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 2, color: "1a3d7c" },
      },
    }),
  );

  // ── Each requirement ──
  for (let i = 0; i < requirements.length; i++) {
    const reqChildren = await buildRequirementSection(requirements[i], i);
    sections.push(...reqChildren);
  }

  // ── Footer ──
  const p0 = requirements.filter((r) => r.urgency?.includes("P0")).length;
  const p1 = requirements.filter((r) => r.urgency?.includes("P1")).length;
  const p2 = requirements.filter((r) => r.urgency?.includes("P2")).length;

  sections.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Priority: Critical(P0) ${p0}, High(P1) ${p1}, Normal(P2) ${p2}  |  Total ${requirements.length} requirements  |  InterAdmin Platform`,
          font: "FangSong",
          size: 20,
          color: "888888",
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 600 },
      border: { top: { style: BorderStyle.SINGLE, size: 1, color: "cccccc" } },
    }),
  );

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: MARGINS } },
        children: sections,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

module.exports = { generateDocxReport };
