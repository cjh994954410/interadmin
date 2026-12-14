/**
 * 业务知识库「分类」选项解析（数据字典可维护）。
 * 零依赖纯函数，便于单测。
 */

export const DEFAULT_KNOWLEDGE_CATEGORIES = ["对公", "个贷", "营运", "普惠"];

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

/**
 * 按字典顺序排列分类键（字典中未定义的排最后，并按中文排序）。
 * 用于业务知识库目录的展示顺序，避免按字符编码排成"个贷在对公前面"。
 * @param {string[]} keys
 * @param {string[]} dictList
 * @returns {string[]}
 */
export function orderCategories(keys, dictList) {
  const list = (Array.isArray(keys) ? keys : []).map((k) => String(k));
  const order = Array.isArray(dictList) ? dictList.map((v) => String(v)) : [];
  return list.slice().sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, "zh-Hans-CN");
  });
}
