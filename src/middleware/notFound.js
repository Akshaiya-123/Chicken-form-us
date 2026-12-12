const AppError = require('../utils/AppError');

const notFound = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, undefined, 'ROUTE_NOT_FOUND'));
};

module.exports = notFound;
