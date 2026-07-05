function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
/**
 * Server-side pagination helper.
 * Usage: router.get('/', auth, async (req, res) => {
 *   const result = await paginate(Model, req.query, { defaultSort: '-createdAt' });
 *   res.json(result);
 * });
 *
 * Options:
 *   - addFields: { field: expression } — uses aggregation $addFields before sort
 *   - defaultSort: "-field" — sort order when query doesn't specify
 */

async function paginate(Model, query = {}, options = {}) {
  const {
    page: pageStr = "1",
    limit: limitStr = "20",
    sort: sortStr,
    ...filters
  } = query;

  const page = Math.max(1, parseInt(pageStr, 10) || 1);
  const limit = Math.min(1000, Math.max(1, parseInt(limitStr, 10) || 20));
  const skip = (page - 1) * limit;

  // Build filter
  const filter = { deleted: false, ...(options.baseFilter || {}) };

  // Exact-match filters
  if (options.exactFilters) {
    for (const key of options.exactFilters) {
      if (
        filters[key] !== undefined &&
        filters[key] !== "" &&
        filters[key] !== null
      ) {
        filter[key] = filters[key];
      }
    }
  }

  // Boolean filters — query params arrive as strings, convert to real booleans
  if (options.booleanFilters) {
    for (const key of options.booleanFilters) {
      if (
        filters[key] !== undefined &&
        filters[key] !== "" &&
        filters[key] !== null
      ) {
        filter[key] = filters[key] === "true" || filters[key] === true;
      }
    }
  }

  // Text search
  if (filters.search && options.searchFields) {
    const or = options.searchFields.map((f) => ({
      [f]: { $regex: escapeRegex(filters.search), $options: "i" },
    }));
    filter.$or = or;
  }

  // Custom filters
  if (options.customFilter) {
    Object.assign(filter, options.customFilter(filters));
  }

  const sort = sortStr || options.defaultSort || "-createdAt";

  // Aggregation mode — supports $addFields for computed sort keys
  if (options.addFields) {
    const sortDir = sort.startsWith("-") ? -1 : 1;
    const sortKey = sort.startsWith("-") ? sort.slice(1) : sort;
    const sortObj = { [sortKey]: sortDir };
    if (sortKey !== "_id") sortObj._id = -1;

    const pipeline = [
      { $match: filter },
      { $addFields: options.addFields },
      { $sort: sortObj },
      { $skip: skip },
      { $limit: limit },
    ];

    const [data, total] = await Promise.all([
      Model.aggregate(pipeline),
      Model.countDocuments(filter).lean(),
    ]);

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // Standard find mode
  const [data, total] = await Promise.all([
    Model.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate(options.populate || [])
      .lean(),
    Model.countDocuments(filter).lean(),
  ]);

  return {
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

module.exports = paginate;
