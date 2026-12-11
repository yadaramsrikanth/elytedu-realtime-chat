const User = require('../../models/user.model');

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Lists registered users excluding the authenticated user, with optional
 * case-insensitive username search and pagination.
 * @param {{ currentUserId: string, search?: string, page?: number, limit?: number }} params
 */
const listUsers = async ({
  currentUserId,
  search = '',
  page = DEFAULT_PAGE,
  limit = DEFAULT_LIMIT,
}) => {
  const normalizedPage =
    Number.isInteger(page) && page >= 1 ? page : DEFAULT_PAGE;
  const normalizedLimit =
    Number.isInteger(limit) && limit >= 1
      ? Math.min(limit, MAX_LIMIT)
      : DEFAULT_LIMIT;

  const filter = {
    _id: { $ne: currentUserId },
  };

  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  if (trimmedSearch) {
    filter.username = {
      $regex: escapeRegex(trimmedSearch),
      $options: 'i',
    };
  }

  const skip = (normalizedPage - 1) * normalizedLimit;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('_id username lastSeen')
      .sort({ username: 1 })
      .skip(skip)
      .limit(normalizedLimit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    users,
    pagination: {
      page: normalizedPage,
      limit: normalizedLimit,
      total,
      totalPages: Math.ceil(total / normalizedLimit),
    },
  };
};

module.exports = {
  listUsers,
  escapeRegex,
};
