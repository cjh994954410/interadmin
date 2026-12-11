const fs = require("node:fs");
const path = require("node:path");

async function loadDatetime() {
  const file = path.join(__dirname, "../../client/src/utils/datetime.js");
  const src = fs.readFileSync(file, "utf8");
  const url =
    "data:text/javascript;base64," + Buffer.from(src, "utf8").toString("base64");
  return import(url);
}

describe("formatDateTime", () => {
  let formatDateTime;

  beforeAll(async () => {
    ({ formatDateTime } = await loadDatetime());
  });

  it("格式为 YYYY-MM-DD HH:mm:ss", () => {
    // 用本地时间构造，避免时区影响断言
    const d = new Date(2026, 11, 11, 15, 4, 5);
    expect(formatDateTime(d)).toBe("2026-12-11 15:04:05");
  });

  it("月/日/时/分/秒都补零", () => {
    const d = new Date(2026, 0, 2, 3, 4, 5);
    expect(formatDateTime(d)).toBe("2026-01-02 03:04:05");
  });

  it("支持毫秒时间戳", () => {
    const d = new Date(2026, 5, 7, 8, 9, 10);
    expect(formatDateTime(d.getTime())).toBe("2026-06-07 08:09:10");
  });

  it("支持本地时间字符串", () => {
    expect(formatDateTime("2026-03-04T05:06:07")).toBe("2026-03-04 05:06:07");
  });

  it("空值返回 --", () => {
    expect(formatDateTime(null)).toBe("--");
    expect(formatDateTime(undefined)).toBe("--");
    expect(formatDateTime("")).toBe("--");
  });

  it("无效日期返回 --", () => {
    expect(formatDateTime("not-a-date")).toBe("--");
    expect(formatDateTime(NaN)).toBe("--");
  });

  it("输出长度固定为 19 个字符", () => {
    expect(formatDateTime(new Date(2026, 11, 11, 23, 59, 59))).toHaveLength(19);
  });
});
