const {
  decodeEntities,
  stripTags,
  parseBingRss,
  parseBaiduHtml,
  needsWebSearch,
  buildSearchQuery,
  extractQueryTokens,
  filterRelevant,
  formatSearchContext,
  formatSources,
  formatWebOnlyAnswer,
} = require("../src/services/webSearchService");

const SAMPLE_RSS = `<?xml version="1.0" encoding="utf-8" ?>
<rss version="2.0"><channel>
  <title>必应：交通银行香蜜支行地址</title>
  <item>
    <title>交通银行深圳香蜜支行-企查查</title>
    <link>https://example.com/a</link>
    <description>&lt;p&gt;地址：深圳市福田区红荔西路深业中城&lt;/p&gt;</description>
  </item>
  <item>
    <title>交通银行香蜜支行 电话 &amp; 营业时间</title>
    <link>https://example.com/b</link>
    <description>0755-82538479 &#39;对私 9:00-17:00&#39;</description>
  </item>
  <item>
    <title>无效链接应被过滤</title>
    <link>javascript:void(0)</link>
    <description>x</description>
  </item>
</channel></rss>`;

describe("HTML 实体与标签处理", () => {
  it("解码常见实体与数字实体", () => {
    expect(decodeEntities("a &amp; b &lt; c &#39;d&#39; &#x4E2D;")).toBe(
      "a & b < c 'd' 中",
    );
  });

  it("去标签并压缩空白", () => {
    expect(stripTags("<p>你好   <b>世界</b></p>")).toBe("你好 世界");
  });
});

describe("Bing RSS 解析", () => {
  it("解析出标题、链接与摘要", () => {
    const items = parseBingRss(SAMPLE_RSS);
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe("交通银行深圳香蜜支行-企查查");
    expect(items[0].link).toBe("https://example.com/a");
    expect(items[0].snippet).toContain("深圳市福田区红荔西路深业中城");
  });

  it("实体被正确解码（&amp; / &#39;）", () => {
    const items = parseBingRss(SAMPLE_RSS);
    expect(items[1].title).toContain("电话 & 营业时间");
    expect(items[1].snippet).toContain("'对私 9:00-17:00'");
  });

  it("过滤非 http 链接并按 limit 截断", () => {
    expect(parseBingRss(SAMPLE_RSS, 1)).toHaveLength(1);
    expect(parseBingRss(SAMPLE_RSS).some((r) => r.link.startsWith("javascript"))).toBe(false);
  });

  it("空输入返回空数组", () => {
    expect(parseBingRss("")).toEqual([]);
    expect(parseBingRss(null)).toEqual([]);
  });
});

describe("联网意图判断", () => {
  it("地址/网点/电话类问题需要联网", () => {
    expect(needsWebSearch("请问交通银行香蜜支行的地址位于哪里？")).toBe(true);
    expect(needsWebSearch("附近哪里有网点")).toBe(true);
    expect(needsWebSearch("营业时间是几点")).toBe(true);
    expect(needsWebSearch("客服电话是多少")).toBe(true);
  });

  it("显式要求联网", () => {
    expect(needsWebSearch("联网查一下交行官网")).toBe(true);
    expect(needsWebSearch("帮我搜索一下最新汇率")).toBe(true);
  });

  it("业务提问不触发联网", () => {
    expect(needsWebSearch("车贷的申请条件是什么")).toBe(false);
    expect(needsWebSearch("房贷最长能贷多少年")).toBe(false);
    expect(needsWebSearch("")).toBe(false);
    expect(needsWebSearch(null)).toBe(false);
  });
});

describe("搜索词清洗", () => {
  it("去掉客套语、疑问词与标点，保留实体并补意图词", () => {
    const q = buildSearchQuery("请问交通银行香蜜支行的地址位于哪里？");
    expect(q).not.toContain("请问");
    expect(q).not.toContain("位于");
    expect(q).toContain("交通银行香蜜支行");
    expect(q).toContain("地址");
  });

  it("电话类问题补「电话」关键词", () => {
    const q = buildSearchQuery("交通银行香蜜支行的客服电话是多少");
    expect(q).toContain("交通银行香蜜支行");
    expect(q).toContain("电话");
    expect(q).not.toContain("多少");
  });

  it("营业时间类问题补关键词", () => {
    const q = buildSearchQuery("香蜜支行营业时间几点");
    expect(q).toContain("营业时间");
  });

  it("空输入返回空字符串", () => {
    expect(buildSearchQuery("")).toBe("");
    expect(buildSearchQuery(null)).toBe("");
  });

  it("查询主体关键词提取（用于相关性判断）", () => {
    const tokens = extractQueryTokens("交通银行香蜜支行的地址 地址");
    expect(tokens).toContain("交通银行香蜜支行");
    expect(tokens.some((t) => t.startsWith("交通银行"))).toBe(true);
  });

  it("过滤掉与查询无关的结果（如「请问」的词典释义）", () => {
    const results = [
      { title: "请问（汉语词语）_百度百科", link: "https://a.com", snippet: "词语释义" },
      { title: "交通银行深圳香蜜支行 - 企查查", link: "https://b.com", snippet: "地址：深圳福田区" },
    ];
    const kept = filterRelevant(results, "交通银行香蜜支行的地址 地址");
    expect(kept).toHaveLength(1);
    expect(kept[0].link).toBe("https://b.com");
  });
});

describe("百度结果页解析", () => {
  const SAMPLE = `
    <div class="result">
      <h3 class="t"><a href="http://www.baidu.com/link?url=abc">交通银行<em>深圳香蜜支行</em>_电话_地址</a></h3>
      <div class="c-abstract">地址：深圳市福田区红荔西路深业中城一期2号楼</div>
    </div>
    <div class="result">
      <h3><a href="http://www.baidu.com/link?url=def">交通银行股份有限公司深圳香蜜支行-爱企查</a></h3>
      <span>成立于1998年</span>
    </div>`;

  it("解析出标题与链接", () => {
    const items = parseBaiduHtml(SAMPLE);
    expect(items).toHaveLength(2);
    expect(items[0].title).toContain("交通银行");
    expect(items[0].link).toContain("baidu.com/link");
  });

  it("摘要来自结果正文", () => {
    const items = parseBaiduHtml(SAMPLE);
    expect(items[0].snippet).toContain("深业中城");
  });

  it("按 limit 截断，空输入返回空数组", () => {
    expect(parseBaiduHtml(SAMPLE, 1)).toHaveLength(1);
    expect(parseBaiduHtml("")).toEqual([]);
  });
});

describe("搜索结果格式化", () => {
  const results = [
    { title: "A", link: "https://a.com", snippet: "摘要A" },
    { title: "B", link: "https://b.com", snippet: "摘要B" },
  ];

  it("提示词参考资料按序号排列", () => {
    const ctx = formatSearchContext(results);
    expect(ctx).toContain("1. A");
    expect(ctx).toContain("链接：https://a.com");
    expect(ctx).toContain("摘要：摘要A");
    expect(ctx).toContain("2. B");
  });

  it("参考来源输出 Markdown 链接", () => {
    const src = formatSources(results);
    expect(src).toContain("[A](https://a.com)");
    expect(src).toContain("参考来源");
    expect(formatSources([])).toBe("");
  });

  it("无大模型时的兜底回答包含标题、链接与免责提示", () => {
    const out = formatWebOnlyAnswer(results, { failureReason: "401 invalid" });
    expect(out).toContain("1. A");
    expect(out).toContain("https://a.com");
    expect(out).toContain("可能过时");
    expect(out).toContain("大模型调用失败");
    expect(formatWebOnlyAnswer([])).toBe("");
  });
});
