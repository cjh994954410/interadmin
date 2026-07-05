/**
 * Normalize API response to extract the data array.
 * Handles both `{ data: [...] }` and raw array responses.
 */
export function extractData(res) {
  if (!res) return [];
  const body = res.data !== undefined ? res.data : res;
  if (Array.isArray(body)) return body;
  if (body && Array.isArray(body.data)) return body.data;
  if (body && body.data) return body.data;
  return [];
}

/**
 * Extract pagination info from a response.
 */
export function extractPagination(res) {
  if (!res) return { total: 0, page: 1, limit: 20 };
  const body = res.data !== undefined ? res.data : res;
  if (body && body.pagination) return body.pagination;
  if (body && body.total !== undefined)
    return { total: body.total, page: body.page || 1, limit: body.limit || 20 };
  return { total: Array.isArray(body) ? body.length : 0, page: 1, limit: 20 };
}

/**
 * Extract a single object from a response.
 */
export function extractItem(res) {
  if (!res) return null;
  const body = res.data !== undefined ? res.data : res;
  if (body && !Array.isArray(body) && typeof body === "object") {
    return body.user || body.item || body;
  }
  return body;
}
