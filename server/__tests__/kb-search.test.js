const fs = require("node:fs");
const path = require("node:path");

async function loadKbSearch() {
  const file = path.join(__dirname, "../../client/src/utils/kbSearch.js");
  const src = fs.readFileSync(file, "utf8");
  const url =
    "data:text/javascript;base64," + Buffer.from(src, "utf8").toString("base64");
  return import(url);
}

const GROUPED = {
  个贷: [
    { _id: "1", title: "车贷（个人汽车消费贷款）", content: "车贷内容" },
    { _id: "2", title: "房贷（个人住房按揭贷款）", content: "房贷内容" },
    { _id: "3", title: "信用贷（个人消费信用贷款）", content: "信用贷内容" },
  ],
  对公: [
    { _id: "4", title: "企业流动资金贷款", content: "流动贷内容" },
    { _id: "5", title: "银行承兑汇票", content: "承兑内容" },
    { _id: "6", title: "InterAdmin 平台说明", content: "说明" },
  ],
};

describe("知识库产品检索 searchProducts", () => {
  let searchProducts;
  let matchSection;

  beforeAll(async () => {
    ({ searchProducts, matchSection } = await loadKbSearch());
  });

  it("空关键词返回空列表（不展示搜索态）", () => {
    expect(searchProducts(GROUPED, "")).toEqual([]);
    expect(searchProducts(GROUPED, "   ")).toEqual([]);
    expect(searchProducts(null, "车贷")).toEqual([]);
  });

  it("按产品名称模糊匹配（车贷）", () => {
    const r = searchProducts(GROUPED, "车贷");
    expect(r).toHaveLength(1);
    expect(r[0].title).toContain("车贷");
    expect(r[0].category).toBe("个贷");
  });

  it("部分关键词命中多个产品（贷）", () => {
    const r = searchProducts(GROUPED, "贷");
    expect(r.map((x) => x.title)).toEqual([
      "车贷（个人汽车消费贷款）",
      "房贷（个人住房按揭贷款）",
      "信用贷（个人消费信用贷款）",
      "企业流动资金贷款",
    ]);
  });

  it("结果保留原分组顺序（个贷在前，对公在后）", () => {
    const cats = searchProducts(GROUPED, "贷").map((x) => x.category);
    expect(cats).toEqual(["个贷", "个贷", "个贷", "对公"]);
  });

  it("忽略大小写（interadmin）", () => {
    const r = searchProducts(GROUPED, "interadmin");
    expect(r).toHaveLength(1);
    expect(r[0].category).toBe("对公");
  });

  it("按分类名搜索返回该分类全部产品（对公）", () => {
    expect(searchProducts(GROUPED, "对公")).toHaveLength(3);
  });

  it("无匹配返回空列表", () => {
    expect(searchProducts(GROUPED, "不存在的产品")).toEqual([]);
  });

  it("结果项保留 _id 与 content，供点击进入详情", () => {
    const [item] = searchProducts(GROUPED, "车贷");
    expect(item._id).toBe("1");
    expect(item.content).toBe("车贷内容");
  });

  it("关键词前后空格被忽略", () => {
    expect(searchProducts(GROUPED, "  房贷  ")).toHaveLength(1);
  });

  it("不修改原始分组数据（无副作用）", () => {
    const snapshot = JSON.stringify(GROUPED);
    searchProducts(GROUPED, "贷");
    expect(JSON.stringify(GROUPED)).toBe(snapshot);
  });

  it("matchSection 空关键词恒命中", () => {
    expect(matchSection({ title: "任意" }, "个贷", "")).toBe(true);
  });
});
