import 'dotenv/config';

const rawDatabaseUrl = process.env.DATABASE_URL || '';

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),
  HOST: '0.0.0.0',
  DATABASE_URL: rawDatabaseUrl,
  isDatabaseConfigured: Boolean(rawDatabaseUrl.trim()),
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || 'http://localhost:3000',
  API_BASE_URL: process.env.API_BASE_URL || 'http://localhost:3000',
  TAP_BASE_URL: (process.env.TAP_BASE_URL || 'https://tap.dakshyaminnovations.in').replace(/\/+$/, ''),
  DAKSHYAM_SUPPORT_WHATSAPP: (process.env.DAKSHYAM_SUPPORT_WHATSAPP || '').replace(/\D/g, ''),
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  isCloudinaryConfigured: Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  ),
  SESSION_COOKIE_NAME: 'di_nfc_session',
  SESSION_TTL_DAYS: Number(process.env.SESSION_TTL_DAYS || 7),
};
