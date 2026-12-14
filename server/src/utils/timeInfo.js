/**
 * 服务器当前时间工具（统一按 Asia/Shanghai 输出）。
 * 零依赖纯函数，便于单测。
 */

const TIMEZONE = "Asia/Shanghai";

const WEEKDAY_ZH = {
  Mon: "周一",
  Tue: "周二",
  Wed: "周三",
  Thu: "周四",
  Fri: "周五",
  Sat: "周六",
  Sun: "周日",
};

/**
 * 取指定时区的年月日时分秒与中文星期。
 * @param {Date} [date]
 * @param {string} [tz]
 * @returns {{year:string,month:string,day:string,hour:string,minute:string,second:string,weekday:string,dateText:string,timeText:string}}
 */
function getTimeParts(date = new Date(), tz = TIMEZONE) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const p = {};
  fmt.formatToParts(date).forEach(({ type, value }) => {
    p[type] = value;
  });
  const hour = p.hour === "24" ? "00" : p.hour;
  const dateText = `${p.year}-${p.month}-${p.day}`;
  const timeText = `${hour}:${p.minute}:${p.second}`;
  return {
    year: p.year,
    month: p.month,
    day: p.day,
    hour,
    minute: p.minute,
    second: p.second,
    weekday: WEEKDAY_ZH[p.weekday] || "",
    dateText,
    timeText,
  };
}

/**
 * 一行文本形式的当前时间：2026-12-14 10:11:22（周日）
 */
function formatNow(date = new Date(), tz = TIMEZONE) {
  const t = getTimeParts(date, tz);
  return `${t.dateText} ${t.timeText}（${t.weekday}）`;
}

/**
 * 判断是否为「时间/日期类」提问（用于本地模式直接作答）。
 * @param {string} message
 * @returns {boolean}
 */
function isTimeQuestion(message) {
  const text = String(message || "").trim();
  if (!text) return false;
  // 明确的时间问法
  if (/(周几|星期几|礼拜几)/.test(text)) return true;
  if (/(现在几点|几点了|当前时间|现在时间|现在时刻)/.test(text)) return true;
  // 「今天/今日/现在」+ 时间相关词，才算时间问题（避免误伤业务提问）
  if (
    /(今天|今日|现在)/.test(text) &&
    /(几号|几日|多少号|日期|时间|星期|周几|礼拜几|哪一天)/.test(text)
  )
    return true;
  return false;
}

/**
 * 直接回答时间类问题。
 * @param {Date} [date]
 * @param {string} [tz]
 * @returns {string}
 */
function buildTimeAnswer(date = new Date(), tz = TIMEZONE) {
  const t = getTimeParts(date, tz);
  return [
    `今天是 **${t.dateText}**，**${t.weekday}**。`,
    "",
    `当前时间：${t.timeText}（${tz}）`,
  ].join("\n");
}

module.exports = {
  TIMEZONE,
  getTimeParts,
  formatNow,
  isTimeQuestion,
  buildTimeAnswer,
};
