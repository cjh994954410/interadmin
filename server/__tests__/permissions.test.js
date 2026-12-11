const {
  validatePermissions,
  wouldRemoveLastAdmin,
} = require("../src/utils/userPermissions");

const PERM_KEYS = [
  "dashboard",
  "requirements",
  "customers",
  "deployments",
  "ops",
  "materials",
  "banks",
  "erp",
  "admin",
  "report",
  "knowledge",
];

describe("validatePermissions", () => {
  it("接受合法权限对象", () => {
    expect(
      validatePermissions({ knowledge: "hidden", dashboard: "view" }, PERM_KEYS),
    ).toBeNull();
  });

  it("允许空对象（不做任何修改）", () => {
    expect(validatePermissions({}, PERM_KEYS)).toBeNull();
  });

  it("拒绝未知权限键（历史 partners/banks 问题）", () => {
    expect(validatePermissions({ partners: "edit" }, PERM_KEYS)).toBe(
      "未知的权限键: partners",
    );
  });

  it("拒绝非法权限值", () => {
    expect(validatePermissions({ dashboard: "super" }, PERM_KEYS)).toBe(
      "权限值不合法: dashboard=super",
    );
  });

  it("拒绝非对象输入", () => {
    expect(validatePermissions(null, PERM_KEYS)).toBe("permissions 必须是对象");
    expect(validatePermissions("all", PERM_KEYS)).toBe("permissions 必须是对象");
    expect(validatePermissions([], PERM_KEYS)).toBe("permissions 必须是对象");
  });
});

describe("wouldRemoveLastAdmin", () => {
  const adminUser = { permissions: { admin: "edit" } };
  const viewerUser = { permissions: { admin: "hidden" } };

  it("拦截唯一管理员的降权", () => {
    expect(wouldRemoveLastAdmin(adminUser, "hidden", 0)).toBe(true);
    expect(wouldRemoveLastAdmin(adminUser, "view", 0)).toBe(true);
  });

  it("存在其它管理员时放行", () => {
    expect(wouldRemoveLastAdmin(adminUser, "hidden", 1)).toBe(false);
  });

  it("保持 edit 或未提交 admin 键时放行", () => {
    expect(wouldRemoveLastAdmin(adminUser, "edit", 0)).toBe(false);
    expect(wouldRemoveLastAdmin(adminUser, undefined, 0)).toBe(false);
  });

  it("非管理员账号降权时放行", () => {
    expect(wouldRemoveLastAdmin(viewerUser, "hidden", 0)).toBe(false);
  });
});
