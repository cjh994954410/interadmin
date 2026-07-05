/**
 * Standardized API response helpers.
 * All list endpoints should use `successList`, single-item endpoints use `success`.
 */

function success(res, data, statusCode = 200) {
  return res.status(statusCode).json(data);
}

function successList(res, data, pagination) {
  const body = { data };
  if (pagination) {
    body.pagination = pagination;
  }
  return res.json(body);
}

function created(res, data) {
  return res.status(201).json(data);
}

function fail(res, message, statusCode = 500) {
  return res.status(statusCode).json({ message });
}

module.exports = { success, successList, created, fail };
