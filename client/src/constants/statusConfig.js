/**
 * Shared status label and color mappings — single source of truth for all views.
 */
export const STATUS_LABELS = {
  requirement: {
    draft: "撰写",
    submitted: "已提交",
    following: "跟进中",
    testing: "测试中",
    released: "已发布",
  },
  customer: {
    lead: "接触中",
    contact: "已联系",
    proposal: "洽谈中",
    negotiation: "商务谈判",
    deployed: "已上线",
    failed: "转化失败",
  },
  deployment: {
    preparing: "待部署",
    deploying: "部署中",
    testing: "测试中",
    live: "已上线",
  },
  ops: {
    normal: "正常",
    warning: "预警",
    abnormal: "异常",
  },
  material: {
    available: "可用",
    inuse: "使用中",
    expired: "已过期",
  },
  erp: {
    done: "已完成",
    progress: "开发中",
    blocked: "受阻",
  },
};

export const STATUS_COLORS = {
  requirement: {
    draft: "default",
    submitted: "processing",
    following: "blue",
    testing: "orange",
    released: "green",
  },
  customer: {
    lead: "default",
    contact: "processing",
    proposal: "blue",
    negotiation: "orange",
    deployed: "green",
    failed: "red",
  },
  deployment: {
    preparing: "default",
    deploying: "processing",
    testing: "orange",
    live: "green",
  },
  ops: {
    normal: "green",
    warning: "orange",
    abnormal: "red",
  },
  material: {
    available: "green",
    inuse: "blue",
    expired: "default",
  },
  erp: {
    done: "green",
    progress: "blue",
    blocked: "red",
  },
};

/** Helper: get label by module and status key */
export function statusLabel(module, key) {
  return STATUS_LABELS[module]?.[key] || key || "";
}

/** Helper: get color by module and status key */
export function statusColor(module, key) {
  return STATUS_COLORS[module]?.[key] || "default";
}
