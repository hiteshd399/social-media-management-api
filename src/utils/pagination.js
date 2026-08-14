export const pagination_meta = ({ page, limit, total }) => ({
  page,
  limit,
  total,
  pages: Math.max(1, Math.ceil(total / limit)),
});

export const pagination_range = ({ page, limit }) => ({
  skip: (page - 1) * limit,
  take: limit,
});
