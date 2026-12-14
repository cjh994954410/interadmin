const {
  getTimeParts,
  formatNow,
  isTimeQuestion,
  buildTimeAnswer,
  TIMEZONE,
} = require("../src/utils/timeInfo");

describe("服务器时间工具", () => {
  it("按 Asia/Shanghai 解析日期与中文星期", () => {
    // 2024-01-01T00:00:00Z = 北京时间 2024-01-01 08:00（周一）
    const t = getTimeParts(new Date("2024-01-01T00:00:00Z"));
    expect(TIMEZONE).toBe("Asia/Shanghai");
    expect(t.dateText).toBe("2024-01-01");
    expect(t.timeText).toBe("08:00:00");
    expect(t.weekday).toBe("周一");
  });

  it("跨日边界按东八区换算", () => {
    // 2024-12-24T16:30:00Z = 北京时间 2024-12-25 00:30（周三）
    const t = getTimeParts(new Date("2024-12-24T16:30:00Z"));
    expect(t.dateText).toBe("2024-12-25");
    expect(t.weekday).toBe("周三");
  });

  it("formatNow 输出 日期+时间+星期", () => {
    const text = formatNow(new Date("2024-06-07T02:09:10Z"));
    expect(text).toBe("2024-06-07 10:09:10（周五）");
  });

  it("识别时间类提问", () => {
    expect(isTimeQuestion("今天是周几？")).toBe(true);
    expect(isTimeQuestion("今天星期几")).toBe(true);
    expect(isTimeQuestion("今天几号")).toBe(true);
    expect(isTimeQuestion("现在几点")).toBe(true);
    expect(isTimeQuestion("当前时间是多少")).toBe(true);
    expect(isTimeQuestion("今天是几月几号")).toBe(true);
  });

  it("业务提问不会被误判为时间问题", () => {
    expect(isTimeQuestion("车贷的申请条件是什么")).toBe(false);
    expect(isTimeQuestion("上线日期是什么")).toBe(false);
    expect(isTimeQuestion("今天车贷利率多少")).toBe(false);
    expect(isTimeQuestion("")).toBe(false);
    expect(isTimeQuestion(null)).toBe(false);
  });

  it("时间回答包含日期与星期", () => {
    const ans = buildTimeAnswer(new Date("2024-01-01T00:00:00Z"));
    expect(ans).toContain("2024-01-01");
    expect(ans).toContain("周一");
    expect(ans).toContain("08:00:00");
    expect(ans).toContain("Asia/Shanghai");
  });
});
