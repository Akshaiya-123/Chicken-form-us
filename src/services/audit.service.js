const AuditLog = require('../models/AuditLog');

const logAudit = async (
  {
    userId,
    action,
    entityType,
    entityId,
    previousValues = null,
    newValues = null,
    remarks,
    req,
  },
  session = null
) => {
  const payload = {
    userId: userId || (req && req.user ? req.user._id : undefined),
    action,
    entityType,
    entityId,
    previousValues,
    newValues,
    remarks,
    ipAddress: req ? req.ip : undefined,
    userAgent: req ? req.get('user-agent') : undefined,
    timestamp: new Date(),
  };

  if (session) {
    const [created] = await AuditLog.create([payload], { session });
    return created;
  }

  return AuditLog.create(payload);
};

module.exports = {
  logAudit,
};
