const startOfUtcDay = (input = new Date()) => {
  const date = new Date(input);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
};

const endOfUtcDay = (input = new Date()) => {
  const date = new Date(input);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
};

const previousUtcDay = (input = new Date()) => {
  const start = startOfUtcDay(input);
  start.setUTCDate(start.getUTCDate() - 1);
  return start;
};

const formatDateKey = (input = new Date()) => {
  const start = startOfUtcDay(input);
  return start.toISOString().slice(0, 10);
};

const buildDateRangeFilter = (startDate, endDate, field = 'date') => {
  if (!startDate && !endDate) return {};
  const range = {};
  if (startDate) range.$gte = startOfUtcDay(startDate);
  if (endDate) range.$lte = endOfUtcDay(endDate);
  return { [field]: range };
};

module.exports = {
  startOfUtcDay,
  endOfUtcDay,
  previousUtcDay,
  formatDateKey,
  buildDateRangeFilter,
};
