// Run once: node seed-manual.js
// Reads the existing HTML manual and creates initial DB sections
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const ManualSection = require("./src/models/ManualSection");

const MONGO_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/interadmin";

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB");

  // === Part 1: Manual sections (手册.html) ===
  await ManualSection.deleteMany({ type: "manual" });

  const htmlPath = path.join(__dirname, "..", "client", "public", "手册.html");
  if (!fs.existsSync(htmlPath)) {
    console.log("手册.html not found at", htmlPath);
    process.exit(1);
  }

  const html = fs.readFileSync(htmlPath, "utf-8");

  // Extract sections by looking for h1/h2 tags as section boundaries
  // Simple approach: split by <h2> tags, use h1 for category
  const sections = [];
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const mainTitle = h1Match
    ? h1Match[1].replace(/<[^>]+>/g, "").trim()
    : "部署使用手册";

  // Extract major sections by h2 boundaries
  const h2Regex = /<h2[^>]*>([\s\S]*?)<\/h2>/gi;
  const h2Matches = [...html.matchAll(h2Regex)];

  for (let i = 0; i < h2Matches.length; i++) {
    const title = h2Matches[i][1].replace(/<[^>]+>/g, "").trim();
    const startIdx = h2Matches[i].index + h2Matches[i][0].length;
    const endIdx =
      i < h2Matches.length - 1 ? h2Matches[i + 1].index : html.length;
    let content = html.slice(startIdx, endIdx);

    // Strip HTML tags but keep structure
    content = content
      .replace(/<h3[^>]*>/g, "\n### ")
      .replace(/<\/h3>/g, "\n")
      .replace(/<p[^>]*>/g, "\n")
      .replace(/<\/p>/g, "\n")
      .replace(/<br\s*\/?>/g, "\n")
      .replace(/<li[^>]*>/g, "- ")
      .replace(/<\/li>/g, "\n")
      .replace(/<strong[^>]*>/g, "**")
      .replace(/<\/strong>/g, "**")
      .replace(/<b[^>]*>/g, "**")
      .replace(/<\/b>/g, "**")
      .replace(/<em[^>]*>/g, "*")
      .replace(/<\/em>/g, "*")
      .replace(/<code[^>]*>/g, "`")
      .replace(/<\/code>/g, "`")
      .replace(/<pre[^>]*>/g, "\n```\n")
      .replace(/<\/pre>/g, "\n```\n")
      .replace(/<img[^>]*src="([^"]*)"[^>]*>/g, "\n![]($1)\n")
      .replace(/<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g, "[$2]($1)")
      .replace(/<[^>]+>/g, "") // strip remaining tags
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const cat =
      sections.length < 3
        ? "部署流程"
        : sections.length < 6
          ? "配置说明"
          : "附录";
    sections.push({ title, content, category: cat, order: i, type: "manual" });
  }

  if (sections.length === 0) {
    // Fallback: import as single section
    const textContent = html
      .replace(/<[^>]+>/g, "\n")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, 50000);
    sections.push({
      title: mainTitle,
      content: "原始手册内容（请分拆为多个章节）:\n\n" + textContent,
      category: "通用",
      order: 0,
    });
  }

  await ManualSection.insertMany(sections);
  console.log(`Manual: ${sections.length} sections`);

  // === Part 2: Knowledge base (知识库.html) ===
  await ManualSection.deleteMany({ type: "knowledge" });
  const kbPath = path.join(__dirname, "..", "client", "public", "知识库.html");
  if (fs.existsSync(kbPath)) {
    const kbHtml = fs.readFileSync(kbPath, "utf-8");
    const strip = (s) =>
      s
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .trim();
    const catRegex =
      /<div class="cat-card"[^>]*>([\s\S]*?)<\/div>\s*(?=<div class="cat-card"|$)/gi;
    const catMatches = [...kbHtml.matchAll(catRegex)];
    const kbSections = [];
    let order = 0;
    for (const catMatch of catMatches) {
      const catBlock = catMatch[1];
      const catTitleMatch = catBlock.match(
        /<div class="cat-title"[^>]*>([^<]*)<\/div>/,
      );
      const catName = catTitleMatch ? strip(catTitleMatch[1]) : "未分类";
      const qaRegex =
        /<div class="qa-item"[^>]*>([\s\S]*?)<\/div>\s*(?=<div class="qa-item"|<div class="qa-ask|<div class="cat-foot|<\/div>\s*$)/gi;
      const qaMatches = [...catBlock.matchAll(qaRegex)];
      for (const qaMatch of qaMatches) {
        const qaBlock = qaMatch[1];
        const qMatch = qaBlock.match(
          /<div class="qa-q"[^>]*>([\s\S]*?)<\/div>/,
        );
        const aMatch = qaBlock.match(
          /<div class="qa-a"[^>]*>([\s\S]*?)<\/div>/,
        );
        const qTitle = qMatch ? strip(qMatch[1]) : "";
        const aContent = aMatch ? strip(aMatch[1]) : strip(qaBlock);
        if (qTitle) {
          kbSections.push({
            title: qTitle,
            content: aContent,
            category: catName,
            order: order++,
            type: "knowledge",
          });
        }
      }
    }
    if (kbSections.length > 0) {
      await ManualSection.insertMany(kbSections);
      console.log(`Knowledge: ${kbSections.length} sections`);
    }
  }

  await mongoose.disconnect();
  console.log("Done");
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
