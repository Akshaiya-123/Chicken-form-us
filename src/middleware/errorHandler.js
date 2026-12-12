const { env } = require('../config/env');
const AppError = require('../utils/AppError');

const handleMongooseValidationError = (err) => {
  const details = Object.values(err.errors || {}).map((e) => ({
    path: e.path,
    message: e.message,
  }));
  return new AppError(400, 'Database validation failed', details, 'MONGOOSE_VALIDATION_ERROR');
};

const handleDuplicateKeyError = (err) => {
  const fields = Object.keys(err.keyPattern || err.keyValue || {});
  const fieldText = fields.length ? fields.join(', ') : 'unique field';
  return new AppError(409, `Duplicate value for ${fieldText}`, err.keyValue, 'DUPLICATE_KEY');
};

const handleCastError = (err) =>
  new AppError(400, `Invalid ${err.path}: ${err.value}`, undefined, 'INVALID_ID');

const errorHandler = (err, _req, res, _next) => {
  let normalizedError = err;

  if (err.name === 'ValidationError') {
    normalizedError = handleMongooseValidationError(err);
  } else if (err.code === 11000) {
    normalizedError = handleDuplicateKeyError(err);
  } else if (err.name === 'CastError') {
    normalizedError = handleCastError(err);
  } else if (err.name === 'JsonWebTokenError') {
    normalizedError = new AppError(401, 'Invalid authentication token', undefined, 'INVALID_TOKEN');
  } else if (err.name === 'TokenExpiredError') {
    normalizedError = new AppError(401, 'Authentication token expired', undefined, 'TOKEN_EXPIRED');
  } else if (err.name === 'MulterError') {
    normalizedError = new AppError(400, `File upload error: ${err.message}`, undefined, 'UPLOAD_ERROR');
  } else if (!(err instanceof AppError)) {
    const statusCode = err.statusCode || 500;
    const message = statusCode >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';
    normalizedError = new AppError(statusCode, message, err.details, err.code);
  }

  const response = {
    success: false,
    message: normalizedError.message,
    code: normalizedError.code || undefined,
    details: normalizedError.details || undefined,
  };

  if (env.nodeEnv === 'development' && normalizedError.statusCode >= 500) {
    response.stack = err.stack;
  }

  res.status(normalizedError.statusCode).json(response);
};

module.exports = errorHandler;
