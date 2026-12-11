const usersService = require('./users.service');
const { sendSuccess } = require('../../utils/apiResponse');

const getUsers = async (req, res, next) => {
  try {
    const { search, page, limit } = req.query;
    const data = await usersService.listUsers({
      currentUserId: req.user.id,
      search,
      page,
      limit,
    });

    return sendSuccess(res, 200, 'Users retrieved successfully.', data);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getUsers,
};
