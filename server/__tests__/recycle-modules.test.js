const fs = require("node:fs");
const path = require("node:path");

// 直接加载 client 端菜单数据源（零依赖），保证测试跑的是生产代码
async function loadMenuConfig() {
  const file = path.join(__dirname, "../../client/src/config/menu.js");
  const src = fs.readFileSync(file, "utf8");
  const url =
    "data:text/javascript;base64," + Buffer.from(src, "utf8").toString("base64");
  return import(url);
}

const perms = (over = {}) => ({
  dashboard: "edit",
  requirements: "edit",
  customers: "edit",
  deployments: "edit",
  ops: "edit",
  materials: "edit",
  banks: "edit",
  erp: "edit",
  admin: "edit",
  report: "edit",
  knowledge: "edit",
  manual: "edit",
  ...over,
});

describe("侧边栏菜单 / 回收站模块一致性", () => {
  let MENU_ITEMS;
  let visibleRecycleModules;
  let recycleModuleLabel;

  beforeAll(async () => {
    ({ MENU_ITEMS, visibleRecycleModules, recycleModuleLabel } =
      await loadMenuConfig());
  });

  it("回收站选项派生自菜单，包含「首页统计」", () => {
    const list = visibleRecycleModules(perms());
    const values = list.map((o) => o.value);
    const labels = list.map((o) => o.label);
    expect(values).toContain("dashboard");
    expect(labels).toContain("首页统计");
  });

  it("菜单与回收站的模块数量一致（当前 10 个）", () => {
    expect(MENU_ITEMS).toHaveLength(10);
    expect(visibleRecycleModules(perms())).toHaveLength(10);
  });

  it("菜单可见性与回收站一致：hidden 的模块两边都不展示", () => {
    const p = perms({ customers: "hidden", knowledge: "hidden", dashboard: "hidden" });
    const values = visibleRecycleModules(p).map((o) => o.value);
    expect(values).not.toContain("customers");
    expect(values).not.toContain("knowledge");
    expect(values).not.toContain("dashboard");
    expect(values).toContain("requirements");
    expect(values).toContain("manual");
  });

  it("view / edit 级别都算可见", () => {
    const values = visibleRecycleModules(
      perms({ dashboard: "view", requirements: "edit" }),
    ).map((o) => o.value);
    expect(values).toContain("dashboard");
    expect(values).toContain("requirements");
  });

  it("全部 hidden 时返回空数组", () => {
    const allHidden = {};
    MENU_ITEMS.forEach((m) => {
      allHidden[m.perm] = "hidden";
    });
    expect(visibleRecycleModules(allHidden)).toEqual([]);
  });

  it("权限为空对象 / null 时按未隐藏处理（与菜单一致）", () => {
    expect(visibleRecycleModules({})).toHaveLength(MENU_ITEMS.length);
    expect(visibleRecycleModules(null)).toHaveLength(MENU_ITEMS.length);
  });

  it("选项只暴露 value / label，不泄露 perm 等内部字段", () => {
    const first = visibleRecycleModules(perms())[0];
    expect(Object.keys(first).sort()).toEqual(["label", "value"]);
  });

  it("权限键与路由/模型一致（服务对接用 banks）", () => {
    const partners = MENU_ITEMS.find((m) => m.path === "/partners");
    expect(partners.perm).toBe("banks");
    expect(partners.recycleModule).toBe("banks");
  });

  it("每个菜单项都有 path / label / perm，recycleModule 允许为 null", () => {
    MENU_ITEMS.forEach((m) => {
      expect(typeof m.path).toBe("string");
      expect(typeof m.label).toBe("string");
      expect(typeof m.perm).toBe("string");
      expect("recycleModule" in m).toBe(true);
    });
  });

  it("回收站模块键反显为菜单名称（表格「模块」列）", () => {
    expect(recycleModuleLabel("knowledge")).toBe("业务知识库");
    expect(recycleModuleLabel("manual")).toBe("部署使用手册");
    expect(recycleModuleLabel("banks")).toBe("服务对接");
    expect(recycleModuleLabel("dashboard")).toBe("首页统计");
    expect(recycleModuleLabel("customers")).toBe("客户营销");
  });

  it("未知模块键原样返回，空值返回 --", () => {
    expect(recycleModuleLabel("unknown")).toBe("unknown");
    expect(recycleModuleLabel(undefined)).toBe("--");
    expect(recycleModuleLabel(null)).toBe("--");
  });
});
