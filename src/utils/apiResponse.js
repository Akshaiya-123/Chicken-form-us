const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null, meta = undefined } = {}) => {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
};

const sendCreated = (res, message = 'Created successfully', data = null) =>
  sendSuccess(res, { statusCode: 201, message, data });

module.exports = {
  sendSuccess,
  sendCreated,
};
