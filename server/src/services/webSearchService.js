/**
 * 联网搜索（Bing RSS，无需 API Key）。
 *
 * 用于回答知识库覆盖不到的事实类问题（网点地址、电话、营业时间等）。
 * 解析函数为纯函数，便于单测。
 */

const BAIDU_HOME = "https://www.baidu.com/";
const BAIDU_SEARCH = "https://www.baidu.com/s";
const BING_SEARCH = "https://www.bing.com/search";
const TIMEOUT_MS = 15000;
const PAGE_TIMEOUT_MS = 8000;

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const COMMON_HEADERS = {
  "User-Agent": UA,
  "Accept-Language": "zh-CN,zh;q=0.9",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

// 百度 Cookie 缓存（过反爬：先访问首页取 cookie）
let baiduCookie = "";
let baiduCookieAt = 0;
const COOKIE_TTL_MS = 30 * 60 * 1000;

// 搜索结果缓存，避免同一问题反复抓取
const CACHE_TTL_MS = 10 * 60 * 1000;
const EMPTY_CACHE_TTL_MS = 2 * 60 * 1000; // 无结果的短期缓存，避免连续轰击被反爬
const cache = new Map();

// 百度请求节流：两次请求至少间隔 1.2 秒，降低被限流概率
const MIN_INTERVAL_MS = 1200;
let lastBaiduAt = 0;
async function throttleBaidu() {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastBaiduAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastBaiduAt = Date.now();
}

const ENTITY_MAP = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

/**
 * 解码常见 HTML 实体（含数字实体）。
 * @param {string} str
 * @returns {string}
 */
function decodeEntities(str) {
  return String(str || "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => ENTITY_MAP[m] || m);
}

/**
 * 去掉 HTML 标签并压缩空白。
 * @param {string} str
 * @returns {string}
 */
function stripTags(str) {
  return decodeEntities(String(str || "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function pickTag(xml, tag) {
  const m = String(xml).match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1] : "";
}

/**
 * 解析 Bing RSS 搜索结果。
 * @param {string} xml
 * @param {number} [limit]
 * @returns {Array<{title:string, link:string, snippet:string}>}
 */
function parseBingRss(xml, limit = 5) {
  const items = [...String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(
    (m) => m[1],
  );
  return items
    .map((raw) => ({
      title: stripTags(pickTag(raw, "title")),
      link: stripTags(pickTag(raw, "link")),
      snippet: stripTags(pickTag(raw, "description")).slice(0, 300),
    }))
    .filter((r) => r.title && /^https?:\/\//i.test(r.link))
    .slice(0, limit);
}

/**
 * 判断问题是否需要联网查询。
 * @param {string} message
 * @returns {boolean}
 */
function needsWebSearch(message) {
  const text = String(message || "").trim();
  if (!text) return false;
  // 明确的联网意图
  if (/(联网|上网|网上查|搜索一下|帮我搜|查一下网页)/.test(text)) return true;
  // 定位/联系方式类事实问题
  if (
    /(地址|位于哪|在哪|哪儿|怎么走|怎么去|乘车|地铁|公交|营业时间|营业厅|网点|门店|电话|客服电话|官网|网址)/.test(
      text,
    )
  )
    return true;
  // 时效性信息
  if (/(今天|现在|最新|最近).*(新闻|汇率|天气|价格|政策|公告)/.test(text)) return true;
  // 人事/职务类：人员变动频繁，模型知识容易过期
  if (
    /(行长|董事长|总裁|总经理|主席|总统|首相|首席执行官|ceo|法定代表人|董事|负责人)/i.test(
      text,
    ) &&
    /(现任|现在|目前|最新|新任|是谁|谁担任|何人|叫什么|哪位)/.test(text)
  )
    return true;
  // 泛问「现在/目前/最新 + 是谁」
  if (/(现在|目前|最新|现任)/.test(text) && /(是谁|谁担任|何人|哪位)/.test(text))
    return true;
  return false;
}

/**
 * 把搜索结果格式化为提示词中的参考资料。
 * @param {Array<{title:string,link:string,snippet:string}>} results
 * @returns {string}
 */
function formatSearchContext(results) {
  const list = Array.isArray(results) ? results : [];
  if (!list.length) return "";
  return list
    .map((r, i) => {
      const lines = [
        `${i + 1}. ${r.title}`,
        `   链接：${r.link}`,
        `   摘要：${r.snippet}`,
      ];
      if (r.pageText) lines.push(`   正文节选：${r.pageText}`);
      return lines.join("\n");
    })
    .join("\n");
}

/**
 * 生成回答末尾的参考来源列表（Markdown）。
 * @param {Array<{title:string,link:string}>} results
 * @returns {string}
 */
function formatSources(results) {
  const list = (Array.isArray(results) ? results : []).filter((r) => r && r.link);
  if (!list.length) return "";
  return (
    "\n\n---\n**参考来源（网络公开信息，仅供参考）**\n" +
    list.map((r, i) => `${i + 1}. [${r.title || r.link}](${r.link})`).join("\n")
  );
}

/**
 * 执行联网搜索，失败时返回空数组（不抛错，避免影响回答）。
 * @param {string} query
 * @param {{limit?:number}} [opts]
 * @returns {Promise<Array<{title:string,link:string,snippet:string}>>}
 */
/**
 * 清洗一段可能被截断的 HTML：去掉脚本/样式、残缺标签，返回纯文本。
 * @param {string} fragment
 * @returns {string}
 */
function cleanHtmlFragment(fragment) {
  let s = String(fragment || "");
  s = s
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  // 片段可能从标签中间开始/结束，先去掉残缺部分，避免把属性文本当正文
  s = s.replace(/^[^<>]*>/, " ").replace(/<[^<>]*$/, " ");
  s = s.replace(/<[^>]*>/g, " ");
  return decodeEntities(s).replace(/\s+/g, " ").trim();
}

// 百度结果页里的噪音模块（笔记、相关搜索、图片等）
const SERP_NOISE = /(百度图片|百度视频|百度音乐|相关搜索|大家还在搜|精选笔记|相关推荐|热门推荐)/;

// 百度自身域名/广告中转，不能作为来源或正文抓取目标
const INTERNAL_HOST =
  /(baidu\.com|baidu\.php|recommend_list|nourl\.ubs|ada\.baidu|hao123)/i;

/**
 * 从结果块附近挑选来源 URL：优先百度的 mu 真实地址（便于引用与抓正文），
 * 拿不到时退回锚点链接（百度中转链，用户仍可点击访问）。
 * @param {string} windowHtml
 * @param {string} anchorHref
 * @returns {string}
 */
function pickRealUrl(windowHtml, anchorHref) {
  const mus = [...String(windowHtml).matchAll(/mu="(https?:\/\/[^"]+)"/g)]
    .map((m) => decodeEntities(m[1]))
    .filter((u) => !INTERNAL_HOST.test(u));
  if (mus.length) return mus[0];
  const href = decodeEntities(String(anchorHref || ""));
  if (/^https?:\/\//i.test(href)) return href;
  return "";
}

/**
 * 解析百度搜索结果页。
 * @param {string} html
 * @param {number} [limit]
 * @returns {Array<{title:string, link:string, snippet:string}>}
 */
function parseBaiduHtml(html, limit = 5) {
  const out = [];
  const seen = new Set();
  const re = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
  let m;
  while ((m = re.exec(html)) && out.length < limit) {
    const block = m[1];
    const a = block.match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!a) continue;
    const title = stripTags(a[2]);
    if (!title || title.length < 4) continue;
    if (SERP_NOISE.test(title)) continue;

    // 真实来源地址（mu 属性优先），顺带取整段文本作为摘要来源
    const windowHtml = html.slice(
      Math.max(0, m.index - 400),
      re.lastIndex + 3000,
    );
    const link = pickRealUrl(windowHtml, a[1]);
    if (!link) continue;
    if (seen.has(link)) continue;
    seen.add(link);

    const snippet = cleanHtmlFragment(windowHtml).slice(0, 400);
    out.push({ title, link, snippet });
  }
  return out;
}

/**
 * 抓取结果页正文（前 N 字），用于补充摘要不足的情况。
 * @param {string} url
 * @param {number} [maxChars]
 * @returns {Promise<string>}
 */
async function fetchPageText(url, maxChars = 1200) {
  const target = String(url || "");
  if (!/^https?:\/\//i.test(target)) return "";
  // 百度中转/广告页没有正文价值，直接跳过
  if (INTERNAL_HOST.test(target)) return "";
  try {
    const res = await fetch(target, {
      headers: COMMON_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    });
    if (!res.ok) return "";
    const type = res.headers.get("content-type") || "";
    if (!/text\/html|text\/plain/i.test(type)) return "";
    const html = await res.text();
    if (looksBlocked(html)) return "";
    const text = cleanHtmlFragment(html.slice(0, 300000));
    if (text.length < 60) return "";
    return text.slice(0, maxChars);
  } catch (_) {
    return "";
  }
}

/**
 * 获取（并缓存）百度 Cookie，用于绕过简单反爬。
 * @returns {Promise<string>}
 */
async function getBaiduCookie(force = false) {
  const fresh = baiduCookie && Date.now() - baiduCookieAt < COOKIE_TTL_MS;
  if (fresh && !force) return baiduCookie;
  try {
    const res = await fetch(BAIDU_HOME, {
      headers: COMMON_HEADERS,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const list =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [];
    baiduCookie = (list || []).map((c) => c.split(";")[0]).join("; ");
    baiduCookieAt = Date.now();
  } catch (_) {
    baiduCookie = "";
  }
  return baiduCookie;
}

/** 反爬校验页特征 */
function looksBlocked(html) {
  const h = String(html || "");
  if (h.length < 20000) return true;
  return /百度安全验证|wappass|请输入验证码/.test(h);
}

async function searchBaidu(query, limit) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await throttleBaidu();
    const cookie = await getBaiduCookie(attempt > 0);
    const url =
      BAIDU_SEARCH +
      "?wd=" +
      encodeURIComponent(query) +
      "&ie=utf-8&rn=" +
      Math.max(10, limit * 2);
    try {
      const res = await fetch(url, {
        headers: {
          ...COMMON_HEADERS,
          ...(cookie ? { Cookie: cookie } : {}),
          Referer: BAIDU_HOME,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) continue;
      const html = await res.text();
      if (looksBlocked(html)) continue;
      const items = parseBaiduHtml(html, limit * 2);
      if (items.length) return items;
    } catch (_) {
      /* 尝试下一个引擎 */
    }
  }
  return [];
}

async function searchBing(query, limit) {
  const url =
    BING_SEARCH +
    "?q=" +
    encodeURIComponent(query) +
    "&format=rss&count=" +
    limit +
    "&setlang=zh-CN";
  try {
    const res = await fetch(url, {
      headers: {
        ...COMMON_HEADERS,
        Accept: "application/rss+xml,text/xml,*/*",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return [];
    return parseBingRss(await res.text(), limit);
  } catch (_) {
    return [];
  }
}

/**
 * 过滤噪音结果（百度图片/视频等）并按标题去重。
 * @param {Array<{title:string,link:string,snippet:string}>} results
 * @returns {Array<{title:string,link:string,snippet:string}>}
 */
function cleanResults(results) {
  const list = Array.isArray(results) ? results : [];
  const seen = new Set();
  return list.filter((r) => {
    const link = String(r.link || "");
    const title = String(r.title || "");
    if (/(image|video|music)\.baidu\.com/i.test(link)) return false;
    if (/^(百度图片|百度视频|百度音乐)/.test(title)) return false;
    const key = title.replace(/\s+/g, "").slice(0, 20);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * 执行联网搜索：百度优先，Bing 兜底；失败返回空数组（不抛错）。
 * @param {string} query
 * @param {{limit?:number, timeout?:number}} [opts]
 * @returns {Promise<Array<{title:string,link:string,snippet:string}>>}
 */
async function searchWeb(query, opts = {}) {
  const cleaned = buildSearchQuery(query);
  if (!cleaned) return [];
  const limit = opts.limit || 5;

  const cacheKey = cleaned + "|" + limit;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.items;

  let items = await searchBaidu(cleaned, limit);
  if (!items.length) items = await searchBing(cleaned, limit);

  // 先过滤无关结果，再剔除图片/视频噪音并按标题去重
  const finalItems = cleanResults(filterRelevant(items, cleaned)).slice(
    0,
    limit,
  );

  // 摘要通常只有几十字，抓取前 2 条结果页正文作为补充（失败不影响整体）
  if (opts.fetchPages !== false && finalItems.length) {
    const targets = finalItems.slice(0, 2);
    await Promise.all(
      targets.map(async (item) => {
        const text = await fetchPageText(item.link, 1200);
        if (text) item.pageText = text;
      }),
    );
  }

  cache.set(cacheKey, {
    at: Date.now(),
    items: finalItems,
    ttl: finalItems.length ? CACHE_TTL_MS : EMPTY_CACHE_TTL_MS,
  });
  return finalItems;
}

/**
 * 无法使用大模型时，直接把搜索结果整理成回答。
 * @param {Array<{title:string,link:string,snippet:string}>} results
 * @param {{failureReason?:string}} [opts]
 * @returns {string}
 */
function formatWebOnlyAnswer(results, opts = {}) {
  const list = Array.isArray(results) ? results : [];
  if (!list.length) return "";
  const lines = ["以下是根据网络搜索找到的信息（仅供参考）：", ""];
  list.forEach((r, i) => {
    lines.push(`**${i + 1}. ${r.title}**`);
    if (r.snippet) lines.push(`> ${r.snippet}`);
    lines.push(`链接：${r.link}`);
    lines.push("");
  });
  if (opts.failureReason) {
    lines.push(
      `> ⚠️ 大模型调用失败：${String(opts.failureReason).slice(0, 240)}`,
    );
  }
  lines.push("> 以上为网络公开信息，可能过时或不准确，请以官方渠道为准。");
  return lines.join("\n");
}

/**
 * 清洗搜索词：去掉客套语、疑问词与标点，保留实体，并按意图补关键词。
 * 例：「请问交通银行香蜜支行的地址位于哪里？」→「交通银行香蜜支行的地址」
 * @param {string} message
 * @returns {string}
 */
function buildSearchQuery(message) {
  const original = String(message || "").trim();
  if (!original) return "";

  let q = original
    .replace(/(请问|麻烦|帮我|帮忙|我想|想知道|请|一下|您好|你好|谢谢)/g, " ")
    .replace(/[？?！!。．,，、；;：:]/g, " ")
    .replace(
      /(位于哪里|位于哪儿|位于哪|在哪里|在哪儿|在哪|什么地方|是什么|是多少|多少|怎么样|如何)/g,
      " ",
    )
    // 时间/疑问修饰词会稀释检索词，去掉但保留职务等实体
    .replace(
      /(现在的|目前的|最新的|现任的|是谁|谁担任|是什么人|是哪位|哪位|现任|现在|目前|最新)/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();

  // 按意图补关键词（避免只留半个句子导致搜不到）
  const intents = [];
  if (/(地址|位于|在哪|哪里|哪儿|位置)/.test(original)) intents.push("地址");
  if (/(电话|联系方式|热线)/.test(original)) intents.push("电话");
  if (/(营业时间|几点|开门|关门)/.test(original)) intents.push("营业时间");
  // 人事职务类补「现任」，提高时效性结果的召回
  if (
    /(行长|董事长|总裁|总经理|主席|总统|首相|首席执行官|ceo|法定代表人|负责人)/i.test(
      original,
    ) &&
    /(现在|目前|现任|最新|是谁|谁担任|哪位)/.test(original)
  )
    intents.push("现任");

  const existing = q;
  intents.forEach((w) => {
    if (!existing.includes(w)) q += " " + w;
  });

  q = q.replace(/\s+/g, " ").trim();
  return q || original;
}

/**
 * 从查询里提取用于相关性判断的关键词（中文 2-6 字片段 + 英文词）。
 * @param {string} query
 * @returns {string[]}
 */
function extractQueryTokens(query) {
  const text = String(query || "");
  const tokens = new Set();
  const cjkRuns = text.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  cjkRuns.forEach((run) => {
    if (run.length <= 12) tokens.add(run);
    // 取前缀片段作为主体（如「交通银行香蜜支行」），提升匹配命中率
    [4, 6, 8].forEach((n) => {
      if (run.length >= n) tokens.add(run.slice(0, n));
    });
  });
  (text.match(/[A-Za-z]{3,}/g) || []).forEach((w) => tokens.add(w));
  return [...tokens].filter((t) => t.length >= 2).slice(0, 12);
}

/**
 * 过滤掉与查询无关的结果（标题/摘要都不包含任何查询关键词时丢弃）。
 * @param {Array<{title:string,link:string,snippet:string}>} results
 * @param {string} query
 * @returns {Array<{title:string,link:string,snippet:string}>}
 */
function filterRelevant(results, query) {
  const list = Array.isArray(results) ? results : [];
  const tokens = extractQueryTokens(query);
  if (!tokens.length) return list;
  return list.filter((r) => {
    const hay = `${r.title || ""} ${r.snippet || ""}`;
    return tokens.some((t) => hay.includes(t));
  });
}

module.exports = {
  decodeEntities,
  stripTags,
  cleanHtmlFragment,
  parseBingRss,
  parseBaiduHtml,
  fetchPageText,
  needsWebSearch,
  buildSearchQuery,
  extractQueryTokens,
  filterRelevant,
  cleanResults,
  formatSearchContext,
  formatSources,
  formatWebOnlyAnswer,
  searchWeb,
};
