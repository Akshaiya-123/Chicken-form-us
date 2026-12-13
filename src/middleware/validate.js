const AppError = require('../utils/AppError');

const formatZodIssues = (issues = []) =>
  issues.map((issue) => ({
    path: Array.isArray(issue.path) ? issue.path.join('.') : '',
    message: issue.message,
    code: issue.code,
  }));

const validate = (schemas = {}) => (req, _res, next) => {
  req.validated = req.validated || {};

  if (schemas.params) {
    const parsed = schemas.params.safeParse(req.params || {});
    if (!parsed.success) {
      return next(new AppError(400, 'Invalid URL parameters', formatZodIssues(parsed.error.issues), 'VALIDATION_ERROR'));
    }
    req.validated.params = parsed.data;
    Object.assign(req.params, parsed.data);
  }

  if (schemas.query) {
    const parsed = schemas.query.safeParse(req.query || {});
    if (!parsed.success) {
      return next(new AppError(400, 'Invalid query parameters', formatZodIssues(parsed.error.issues), 'VALIDATION_ERROR'));
    }
    req.validated.query = parsed.data;
  }

  if (schemas.body) {
    const parsed = schemas.body.safeParse(req.body || {});
    if (!parsed.success) {
      const issues = formatZodIssues(parsed.error.issues);
      const summary = issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join('; ');
      return next(new AppError(400, summary ? `Validation failed (${summary})` : 'Validation failed', issues, 'VALIDATION_ERROR'));
    }
    req.validated.body = parsed.data;
    req.body = parsed.data;
  }

  return next();
};

module.exports = validate;
