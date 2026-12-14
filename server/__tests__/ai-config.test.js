const {
  normalizeAiConfig,
  normalizeApiUrl,
  maskApiKey,
} = require("../src/services/aiConfigService");

describe("AI 配置归一化", () => {
  it("无任何配置时使用默认值（本地模式）", () => {
    const c = normalizeAiConfig({}, {});
    expect(c.mode).toBe("local");
    expect(c.apiKey).toBe("");
    expect(c.apiUrl).toBe("https://api.deepseek.com/v1/chat/completions");
    expect(c.model).toBe("deepseek-chat");
  });

  it("环境变量可作为密钥来源", () => {
    const c = normalizeAiConfig({}, { LLM_API_KEY: "sk-env" });
    expect(c.apiKey).toBe("sk-env");
  });

  it("DEEPSEEK_API_KEY 作为备用环境变量", () => {
    const c = normalizeAiConfig({}, { DEEPSEEK_API_KEY: "sk-ds" });
    expect(c.apiKey).toBe("sk-ds");
  });

  it("数据库配置优先于环境变量", () => {
    const c = normalizeAiConfig(
      { aiMode: "llm", llmApiKey: "sk-db", llmApiUrl: "https://x/v1", llmModel: "m2" },
      { LLM_API_KEY: "sk-env" },
    );
    expect(c.mode).toBe("llm");
    expect(c.apiKey).toBe("sk-db");
    // 地址会被补全为完整接口路径
    expect(c.apiUrl).toBe("https://x/v1/chat/completions");
    expect(c.model).toBe("m2");
  });

  it("非法模式回退为 local", () => {
    expect(normalizeAiConfig({ aiMode: "hack" }, {}).mode).toBe("local");
    expect(normalizeAiConfig({ aiMode: "" }, {}).mode).toBe("local");
  });

  it("缺少的字段回退到默认/环境值", () => {
    const c = normalizeAiConfig({ aiMode: "llm" }, {});
    expect(c.mode).toBe("llm");
    expect(c.apiUrl).toBe("https://api.deepseek.com/v1/chat/completions");
    expect(c.model).toBe("deepseek-chat");
    expect(c.apiKey).toBe("");
  });

  it("联网查询默认开启，显式 off 时关闭", () => {
    expect(normalizeAiConfig({}, {}).webSearch).toBe(true);
    expect(normalizeAiConfig({ aiWebSearch: "on" }, {}).webSearch).toBe(true);
    expect(normalizeAiConfig({ aiWebSearch: "off" }, {}).webSearch).toBe(false);
  });
});

describe("API 地址自动补全", () => {
  const FULL = "https://api.deepseek.com/v1/chat/completions";

  it("只填域名时补全标准路径", () => {
    expect(normalizeApiUrl("https://api.deepseek.com")).toBe(FULL);
    expect(normalizeApiUrl("https://api.deepseek.com/")).toBe(FULL);
    expect(normalizeApiUrl("  https://api.deepseek.com  ")).toBe(FULL);
  });

  it("只填到 /v1 时补全 /chat/completions", () => {
    expect(normalizeApiUrl("https://api.deepseek.com/v1")).toBe(FULL);
    expect(normalizeApiUrl("https://api.deepseek.com/v1/")).toBe(FULL);
    expect(normalizeApiUrl("http://localhost:11434/v1")).toBe(
      "http://localhost:11434/v1/chat/completions",
    );
  });

  it("已填完整路径时原样保留", () => {
    expect(normalizeApiUrl(FULL)).toBe(FULL);
    expect(normalizeApiUrl("https://x.com/chat/completions")).toBe(
      "https://x.com/chat/completions",
    );
    expect(normalizeApiUrl("https://x.com/api/v1/chat/completions")).toBe(
      "https://x.com/api/v1/chat/completions",
    );
  });

  it("空值返回默认完整地址", () => {
    expect(normalizeApiUrl("")).toBe(FULL);
    expect(normalizeApiUrl(null)).toBe(FULL);
    expect(normalizeApiUrl(undefined)).toBe(FULL);
  });

  it("配置读取时应用地址补全", () => {
    const c = normalizeAiConfig({ aiMode: "llm", llmApiUrl: "https://api.deepseek.com" }, {});
    expect(c.apiUrl).toBe(FULL);
  });
});

describe("API 密钥半掩码", () => {
  it("保留前 6 位与后 4 位，中间以 **** 代替", () => {
    expect(maskApiKey("sk-f5a1b2c3d4e5f6a7b8c9d0e1f2g3fad")).toBe(
      "sk-f5a****3fad",
    );
  });

  it("明文不出现在掩码结果中", () => {
    const key = "sk-0123456789abcdef0123456789abcdef";
    const masked = maskApiKey(key);
    expect(masked).not.toBe(key);
    expect(key.slice(6, -4)).not.toContain(masked.slice(6, 10));
  });

  it("短密钥整体掩码，避免泄露", () => {
    expect(maskApiKey("sk-12345")).toBe("****");
    expect(maskApiKey("1234567890")).toBe("****");
  });

  it("空值返回空字符串", () => {
    expect(maskApiKey("")).toBe("");
    expect(maskApiKey(null)).toBe("");
    expect(maskApiKey(undefined)).toBe("");
  });

  it("首尾空白被忽略", () => {
    expect(maskApiKey("  sk-abcdefghijklmnop  ")).toBe("sk-abc****mnop");
  });
});
