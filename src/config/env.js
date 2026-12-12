const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const parseBoolean = (value, defaultValue = false) => {
  if (value === undefined || value === null || value === '') return defaultValue;
  return String(value).toLowerCase() === 'true';
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nsr_poultry_erp',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'test-only-jwt-secret-key-nsr-poultry' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  jwtCookieExpiresIn: Number(process.env.JWT_COOKIE_EXPIRES_IN) || 1,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  eggsPerTray: Number(process.env.EGGS_PER_TRAY) || 30,
  allowSelfApproval: parseBoolean(process.env.ALLOW_SELF_APPROVAL, false),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: parseBoolean(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'no-reply@nsrpoultry.local',
  },
};

const validateEnv = () => {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }
};

module.exports = { env, validateEnv };
