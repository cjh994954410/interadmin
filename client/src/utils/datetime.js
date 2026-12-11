/**
 * 日期时间格式化工具（零依赖，便于单测）。
 * 输出本地时区的 YYYY-MM-DD HH:mm:ss。
 */

/**
 * @param {Date|string|number|null|undefined} value
 * @returns {string} 格式化后的时间；无效/空值返回 "--"
 */
export function formatDateTime(value) {
  if (value === null || value === undefined || value === "") return "--";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "--";
  const p = (n) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  );
}
