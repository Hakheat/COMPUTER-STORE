import 'dotenv/config';

export const appConfig = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  name: process.env.APP_NAME || 'Electronics Platform API',
  timezone: process.env.APP_TIMEZONE || 'Asia/Phnom_Penh',
  defaultCurrency: process.env.DEFAULT_CURRENCY || 'USD',
  khrExchangeRate: Number(process.env.KHR_EXCHANGE_RATE || 4100),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret:
    process.env.JWT_SECRET || 'dev-only-insecure-secret-change-in-production',
  jwtExpiresInSeconds: 8 * 60 * 60,
  authProvider: process.env.AUTH_PROVIDER || 'mock',
};
