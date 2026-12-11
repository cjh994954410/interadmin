/**
 * 用户权限写入的校验逻辑（纯函数，便于单测）。
 * 供 routes/users.js 使用。
 */

const PERM_VALUES = ["hidden", "view", "edit"];

/**
 * 校验提交的 permissions 对象：键必须在白名单内，值必须是合法级别。
 * @param {unknown} permissions
 * @param {string[]} allowedKeys 来自 User schema 的权限键
 * @returns {string|null} 错误信息；null 表示通过
 */
function validatePermissions(permissions, allowedKeys) {
  if (
    permissions === null ||
    typeof permissions !== "object" ||
    Array.isArray(permissions)
  ) {
    return "permissions 必须是对象";
  }
  for (const [key, value] of Object.entries(permissions)) {
    if (!allowedKeys.includes(key)) return `未知的权限键: ${key}`;
    if (!PERM_VALUES.includes(value)) return `权限值不合法: ${key}=${value}`;
  }
  return null;
}

/**
 * 判断本次更新是否会移除系统中最后一个 admin=edit 账号。
 * @param {{ permissions?: Record<string,string> }} user 目标用户（更新前）
 * @param {string|undefined} nextAdminValue 本次提交的 admin 权限值
 * @param {number} otherAdminCount 除目标用户外，拥有 admin=edit 的账号数量
 * @returns {boolean} true 表示应拒绝
 */
function wouldRemoveLastAdmin(user, nextAdminValue, otherAdminCount) {
  if (user?.permissions?.admin !== "edit") return false;
  if (nextAdminValue === undefined || nextAdminValue === "edit") return false;
  return otherAdminCount <= 0;
}

module.exports = { PERM_VALUES, validatePermissions, wouldRemoveLastAdmin };
