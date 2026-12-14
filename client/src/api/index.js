import client from "./client";

// ==================== Search ====================
export const search = {
  query: (q) => client.get("/search", { params: { q } }),
};

// ==================== Auth ====================
export const auth = {
  login: (username, password) =>
    client.post("/auth/login", { username, password }),
  changePassword: (oldPwd, newPwd) =>
    client.post("/auth/change-password", {
      oldPassword: oldPwd,
      newPassword: newPwd,
    }),
  getMe: () => client.get("/auth/me"),
  logout: () => client.post("/auth/logout"),
};

// ==================== Users ====================
export const users = {
  list: () => client.get("/users"),
  create: (data) => client.post("/users", data),
  update: (id, data) => client.put(`/users/${id}`, data),
  disable: (id) => client.put(`/users/${id}/disable`),
  enable: (id) => client.put(`/users/${id}/enable`),
};

// ==================== Requirements ====================
export const requirements = {
  list: (params) => client.get("/requirements", { params: params || {} }),
  create: (data) => client.post("/requirements", data),
  update: (id, data) => client.put(`/requirements/${id}`, data),
  delete: (id) => client.put(`/requirements/${id}/delete`),
  addLedger: (id, data) => client.post(`/requirements/${id}/ledger`, data),
  exportWord: (ids) =>
    client.get("/requirements/export", {
      params: { ids: (ids || []).join(",") },
    }),
  batch: (data) => client.post("/requirements/batch", data),
  monthlyReport: (params) =>
    client.get("/requirements/monthly-report", { params }),
};

// ==================== Customers ====================
export const customers = {
  list: (params) => client.get("/customers", { params: params || {} }),
  create: (data) => client.post("/customers", data),
  update: (id, data) => client.put(`/customers/${id}`, data),
  addFollowup: (id, data) => client.post(`/customers/${id}/followup`, data),
  monthlyReport: (year, month) =>
    client.get("/customers/monthly-report", { params: { year, month } }),
  transferToDeploy: (id) => client.post(`/customers/${id}/transfer-deploy`),
  delete: (id) => client.put(`/customers/${id}/delete`),
  batch: (data) => client.post("/customers/batch", data),
};

// ==================== Deployments ====================
export const deployments = {
  list: (params) => client.get("/deployments", { params: params || {} }),
  create: (data) => client.post("/deployments", data),
  update: (id, data) => client.put(`/deployments/${id}`, data),
  goLive: (id) => client.post(`/deployments/${id}/go-live`),
  delete: (id) => client.put(`/deployments/${id}/delete`),
  batch: (data) => client.post("/deployments/batch", data),
};

// ==================== Ops ====================
export const ops = {
  list: (params) => client.get("/ops", { params: params || {} }),
  create: (data) => client.post("/ops", data),
  bulkImport: (data) => client.post("/ops/import", data),
  update: (id, data) => client.put(`/ops/${id}`, data),
  addLedger: (id, data) => client.post(`/ops/${id}/ledger`, data),
  monthlyReport: (year, month) =>
    client.get("/ops/monthly-report", { params: { year, month } }),
  delete: (id) => client.put(`/ops/${id}/delete`),
  batch: (data) => client.post("/ops/batch", data),
};

// ==================== Materials ====================
export const materials = {
  list: (params) => client.get("/materials", { params: params || {} }),
  create: (data) => client.post("/materials", data),
  update: (id, data) => client.put(`/materials/${id}`, data),
  borrow: (id, data) => client.post(`/materials/${id}/borrow`, data),
  returnMaterial: (id) => client.post(`/materials/${id}/return`),
  uploadAttachment: (id, formData) =>
    client.post(`/materials/${id}/upload`, formData),
  delete: (id) => client.put(`/materials/${id}/delete`),
  batch: (data) => client.post("/materials/batch", data),
};

// ==================== Partners ====================
export const partners = {
  list: () => client.get("/partners"),
  create: (data) => client.post("/partners", data),
  update: (id, data) => client.put(`/partners/${id}`, data),
  delete: (id) => client.put(`/partners/${id}/delete`),
  batch: (data) => client.post("/partners/batch", data),
};

// ==================== ERP ====================
export const erp = {
  list: () => client.get("/erp"),
  create: (data) => client.post("/erp", data),
  update: (id, data) => client.put(`/erp/${id}`, data),
  delete: (id) => client.put(`/erp/${id}/delete`),
  batch: (data) => client.post("/erp/batch", data),
};

// ==================== Logs ====================
export const logs = {
  list: (params) => client.get("/logs", { params }),
  exportLogs: (params) =>
    client.get("/logs/export", { params, responseType: "blob" }),
};

// ==================== Dict ====================
export const dict = {
  get: () => client.get("/dict"),
  update: (data) => client.put("/dict", data),
};

// ==================== Calendar ====================
export const calendar = {
  list: () => client.get("/calendar"),
  create: (data) => client.post("/calendar", data),
  update: (id, data) => client.put(`/calendar/${id}`, data),
  delete: (id) => client.delete(`/calendar/${id}`),
};

// ==================== Health ====================
export const health = {
  check: () => client.get("/health"),
};

// ==================== Config ====================
export const configApi = {
  get: () => client.get("/config"),
  update: (data) => client.put("/config", data),
  getUpdates: () => client.get("/config/updates"),
  getAi: () => client.get("/config/ai"),
  updateAi: (data) => client.put("/config/ai", data),
  testAi: () => client.post("/config/ai/test"),
};

// ==================== Recycle Bin ====================
export const recycleBin = {
  list: (module) =>
    client.get(`/${module || "customers"}?deleted=true&page=1&limit=50`),
  restore: (module, id) => client.put(`/${module}/${id}/restore`),
};

// ==================== Stats ====================
export const stats = {
  monthly: (months, year) =>
    client.get("/stats/monthly", { params: { months, year } }),
  summary: () => client.get("/stats/summary"),
  opsSummary: (year) => client.get("/stats/ops-summary", { params: { year } }),
};

export const notifications = { get: () => client.get("/notifications") };

export const reportApi = {
  generateWeekly: (data) =>
    client.post("/report/weekly", data, { timeout: 300000 }),
  downloadWeekly: () =>
    client.get("/report/weekly/download", { responseType: "blob" }),
};

export const chatApi = {
  send: (message) => client.post("/chat", { message }),
  clear: () => client.post("/chat/clear"),
};

export const manual = {
  list: (type = "manual") => client.get("/manual", { params: { type } }),
  create: (data) => client.post("/manual", data),
  update: (id, data) => client.put(`/manual/${id}`, data),
  delete: (id) => client.delete(`/manual/${id}`),
  upload: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    // 注意：不要手动设置 Content-Type。浏览器/axios 会自动补上
    // `multipart/form-data; boundary=...`；手动设置会丢失 boundary，
    // 导致后端 multer 报 "Multipart: Boundary not found"（上传失败）。
    return client.post("/manual/upload", fd);
  },
};

export default {
  auth,
  users,
  requirements,
  customers,
  deployments,
  ops,
  materials,
  partners,
  erp,
  logs,
  dict,
  calendar,
  health,
  configApi,
  recycleBin,
  stats,
  notifications,
  reportApi,
  chatApi,
  manual,
};
