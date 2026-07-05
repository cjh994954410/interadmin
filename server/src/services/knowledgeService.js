/**
 * Knowledge base loader — reads all .md files from data/ and data/knowledge/.
 */
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "..", "data");

function loadKnowledge() {
  const parts = [];
  const mainPath = path.join(DATA_DIR, "system-knowledge.md");
  if (fs.existsSync(mainPath)) parts.push(fs.readFileSync(mainPath, "utf-8"));
  const dirPath = path.join(DATA_DIR, "knowledge");
  if (fs.existsSync(dirPath)) {
    fs.readdirSync(dirPath)
      .filter((f) => f.endsWith(".md"))
      .sort()
      .forEach((f) => {
        parts.push(
          "\n\n## " +
            f.replace(/\.md$/, "") +
            "\n" +
            fs.readFileSync(path.join(dirPath, f), "utf-8"),
        );
      });
  }
  return parts.join("\n");
}

// Load once at module init
const knowledgeText = loadKnowledge();

module.exports = { loadKnowledge, knowledgeText };
