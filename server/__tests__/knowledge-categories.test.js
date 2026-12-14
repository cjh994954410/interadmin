const fs = require("node:fs");
const path = require("node:path");

async function loadCategories() {
  const file = path.join(
    __dirname,
    "../../client/src/utils/knowledgeCategories.js",
  );
  const src = fs.readFileSync(file, "utf8");
  const url =
    "data:text/javascript;base64," + Buffer.from(src, "utf8").toString("base64");
  return import(url);
}

// 默认分类（对公 / 个贷 / 营运 / 普惠）
const DEFAULT_CATS = ["对公", "个贷", "营运", "普惠"];

describe("业务知识库分类选项", () => {
  let resolveKnowledgeCategories;
  let buildCategoryOptions;
  let orderCategories;
  let DEFAULT_KNOWLEDGE_CATEGORIES;

  beforeAll(async () => {
    ({
      resolveKnowledgeCategories,
      buildCategoryOptions,
      orderCategories,
      DEFAULT_KNOWLEDGE_CATEGORIES,
    } = await loadCategories());
  });

  it("字典为空时回退默认分类（含营运/普惠）", () => {
    expect(resolveKnowledgeCategories([])).toEqual(DEFAULT_CATS);
    expect(resolveKnowledgeCategories(null)).toEqual(DEFAULT_CATS);
    expect(resolveKnowledgeCategories(undefined)).toEqual(DEFAULT_CATS);
    expect(DEFAULT_KNOWLEDGE_CATEGORIES).toEqual(DEFAULT_CATS);
  });

  it("使用字典中维护的分类", () => {
    expect(resolveKnowledgeCategories(["对公", "个贷", "同业"])).toEqual([
      "对公",
      "个贷",
      "同业",
    ]);
  });

  it("去除空白项与重复项，并保持顺序", () => {
    expect(
      resolveKnowledgeCategories([" 对公 ", "", "个贷", "对公", "  "]),
    ).toEqual(["对公", "个贷"]);
  });

  it("全部为空时回退默认值", () => {
    expect(resolveKnowledgeCategories(["", "   "])).toEqual(DEFAULT_CATS);
  });

  it("下拉选项格式为 value/label", () => {
    const opts = buildCategoryOptions(["对公", "个贷"]);
    expect(opts).toEqual([
      { value: "对公", label: "对公" },
      { value: "个贷", label: "个贷" },
    ]);
  });

  it("当前值不在字典里时并入选项（编辑旧数据不丢值）", () => {
    const opts = buildCategoryOptions(["对公", "个贷"], "票据");
    expect(opts.map((o) => o.value)).toEqual(["对公", "个贷", "票据"]);
  });

  it("当前值已在字典里时不重复", () => {
    const opts = buildCategoryOptions(["对公", "个贷"], "个贷");
    expect(opts.map((o) => o.value)).toEqual(["对公", "个贷"]);
  });

  it("字典为空 + 当前值存在时，默认分类与当前值都保留", () => {
    const opts = buildCategoryOptions(null, "同业");
    expect(opts.map((o) => o.value)).toEqual([...DEFAULT_CATS, "同业"]);
  });
});

describe("业务知识库分类展示顺序", () => {
  let orderCategories;

  beforeAll(async () => {
    ({ orderCategories } = await loadCategories());
  });

  it("按字典顺序排列，而不是字符编码顺序", () => {
    // 字符编码顺序会是 个贷 < 对公 < 普惠 < 营运
    expect(orderCategories(["营运", "个贷", "对公", "普惠"], DEFAULT_CATS)).toEqual(
      DEFAULT_CATS,
    );
  });

  it("字典中未定义的分类排在最后，并按中文排序", () => {
    expect(orderCategories(["临时", "对公", "其他"], DEFAULT_CATS)).toEqual([
      "对公",
      "临时",
      "其他",
    ]);
  });

  it("不修改原数组，空输入返回空数组", () => {
    const input = ["普惠", "对公"];
    orderCategories(input, DEFAULT_CATS);
    expect(input).toEqual(["普惠", "对公"]);
    expect(orderCategories([], DEFAULT_CATS)).toEqual([]);
    expect(orderCategories(null, DEFAULT_CATS)).toEqual([]);
  });
});
