/**
 * 业务知识库产品检索（模糊匹配产品名称）。
 * 零依赖纯函数，便于单测。
 */

/**
 * 判断章节是否命中关键词（产品名称或分类包含关键词，忽略大小写）。
 * @param {{ title?: string }} section
 * @param {string} category
 * @param {string} keyword
 * @returns {boolean}
 */
export function matchSection(section, category, keyword) {
  const kw = String(keyword || "").trim().toLowerCase();
  if (!kw) return true;
  const title = String(section?.title || "").toLowerCase();
  const cat = String(category || "").toLowerCase();
  return title.includes(kw) || cat.includes(kw);
}

/**
 * 按关键词搜索产品，返回扁平的结果列表（带分类），保留原分组顺序。
 * 章节对象里的字段（_id、title、content 等）原样保留，便于点击后直接打开详情。
 * @param {Record<string, any[]>} grouped
 * @param {string} keyword
 * @returns {Array<any & { category: string }>}
 */
export function searchProducts(grouped, keyword) {
  const kw = String(keyword || "").trim();
  if (!kw) return [];
  const results = [];
  for (const [category, sections] of Object.entries(grouped || {})) {
    for (const section of sections || []) {
      if (matchSection(section, category, kw)) {
        results.push({ ...section, category });
      }
    }
  }
  return results;
}
