const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: false, versionKey: false }
);

const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

const getNextSequence = async (key, session = null) => {
  const options = {
    returnDocument: 'after',
    upsert: true,
    setDefaultsOnInsert: true,
  };
  if (session) options.session = session;

  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    options
  );
  return doc.seq;
};

const formatCode = (prefix, seq, pad = 5) => `${prefix}-${String(seq).padStart(pad, '0')}`;

const nextCode = async (key, prefix, session = null, pad = 5) => {
  const seq = await getNextSequence(key, session);
  return formatCode(prefix, seq, pad);
};

module.exports = {
  Counter,
  getNextSequence,
  formatCode,
  nextCode,
};
