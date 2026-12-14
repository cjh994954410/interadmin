const { extractTerms, formatResults } = require("../src/services/localAnswerService");

describe("本地知识库问答 - 检索词提取", () => {
  it("中文问句能提取出关键词（含 4 字术语）", () => {
    const terms = extractTerms("车贷的申请条件是什么");
    expect(terms).toContain("车贷");
    expect(terms).toContain("申请条件");
  });

  it("英文/数字混合能按分隔符切分", () => {
    const terms = extractTerms("LLM_API_KEY 怎么配置？");
    expect(terms.join(" ")).toContain("llm_api_key");
  });

  it("空提问返回空数组", () => {
    expect(extractTerms("")).toEqual([]);
    expect(extractTerms("   ")).toEqual([]);
    expect(extractTerms(null)).toEqual([]);
  });

  it("检索词数量受限（避免查询过宽）", () => {
    const terms = extractTerms("我想了解对公结算账户开户流程以及需要准备哪些材料清单");
    expect(terms.length).toBeLessThanOrEqual(24);
  });

  it("短问句会保留整句", () => {
    expect(extractTerms("房贷")).toContain("房贷");
  });
});

describe("本地知识库问答 - 回答格式化（完整不截断）", () => {
  const longContent = "## 产品定义\n\n" + "这是一段很长的正文内容，用来验证不会被截断。".repeat(30);

  it("包含完整正文，不出现省略号", () => {
    const out = formatResults([
      {
        title: "车贷",
        category: "个贷",
        type: "knowledge",
        content: longContent,
      },
    ]);
    expect(out).toContain(longContent);
    expect(out).not.toContain("…");
    expect(out).not.toContain("...");
    expect(out).toContain("## 1. 车贷");
    expect(out).toContain("业务知识库");
    expect(out).toContain("个贷");
  });

  it("多条结果分别完整展示并带分隔线", () => {
    const out = formatResults([
      { title: "车贷", category: "个贷", type: "knowledge", content: "内容A" },
      { title: "房贷", category: "个贷", type: "manual", content: "内容B" },
    ]);
    expect(out).toContain("## 1. 车贷");
    expect(out).toContain("## 2. 房贷");
    expect(out).toContain("内容A");
    expect(out).toContain("内容B");
    expect(out).toContain("部署使用手册");
    expect((out.match(/---/g) || []).length).toBe(2);
  });

  it("空结果显示空字符串", () => {
    expect(formatResults([])).toBe("");
    expect(formatResults(null)).toBe("");
  });

  it("内容为空时给出占位说明，而不是省略号", () => {
    const out = formatResults([
      { title: "产品", category: "对公", type: "knowledge", content: "" },
    ]);
    expect(out).toContain("（该章节暂无内容）");
    expect(out).not.toContain("…");
  });

  it("分类缺失时显示未分类", () => {
    const out = formatResults([{ title: "X", type: "knowledge", content: "c" }]);
    expect(out).toContain("未分类");
  });

  it("开头标明命中条数", () => {
    const out = formatResults([
      { title: "A", category: "个贷", type: "knowledge", content: "a" },
      { title: "B", category: "个贷", type: "knowledge", content: "b" },
    ]);
    expect(out.startsWith("已在内部知识库中找到 2 条相关内容：")).toBe(true);
  });
});
