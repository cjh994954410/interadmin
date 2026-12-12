/**
 * 业务知识库「分类」选项解析（数据字典可维护）。
 * 零依赖纯函数，便于单测。
 */

export const DEFAULT_KNOWLEDGE_CATEGORIES = ["对公", "个贷"];

/**
 * 规范化字典里的分类列表：去空、去重、保持顺序；为空时回退默认值。
 * @param {unknown} list
 * @returns {string[]}
 */
export function resolveKnowledgeCategories(list) {
  const cleaned = (Array.isArray(list) ? list : [])
    .map((v) => String(v ?? "").trim())
    .filter(Boolean);
  const unique = [...new Set(cleaned)];
  return unique.length ? unique : [...DEFAULT_KNOWLEDGE_CATEGORIES];
}

/**
 * 生成下拉选项：把当前记录已有的分类也并入，避免编辑旧数据时值不在选项里。
 * @param {string[]} categories
 * @param {string} [current]
 * @returns {{ value: string, label: string }[]}
 */
export function buildCategoryOptions(categories, current) {
  const base = resolveKnowledgeCategories(categories);
  const cur = String(current ?? "").trim();
  const all = cur && !base.includes(cur) ? [...base, cur] : base;
  return all.map((c) => ({ value: c, label: c }));
}
