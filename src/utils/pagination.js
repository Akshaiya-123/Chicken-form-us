const parsePagination = (query = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = query.limit ?? query.pageSize;
  const limit = Math.min(200, Math.max(1, Number.parseInt(rawLimit, 10) || 20));
  const skip = (page - 1) * limit;
  const sortBy = typeof query.sortBy === 'string' && query.sortBy.trim() ? query.sortBy.trim() : 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
  return { page, limit, skip, sort: { [sortBy]: sortOrder } };
};

const buildPaginationMeta = ({ total, page, limit }) => ({
  total,
  page,
  limit,
  pageSize: limit,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

module.exports = {
  parsePagination,
  buildPaginationMeta,
};
