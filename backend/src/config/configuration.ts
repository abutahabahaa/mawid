export default () => ({
  port: parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim()),
  appUrl: (process.env.APP_URL ?? (process.env.CORS_ORIGINS ?? 'http://localhost:3000').split(',')[0]).trim().replace(/\/$/, ''),
  db: {
    url: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL === 'true',
    sync: process.env.DB_SYNC !== 'false',
  },
  mongo: { uri: process.env.MONGO_URI },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'dev-secret',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  },
  business: {
    currency: process.env.CURRENCY ?? 'ILS',
    timezone: process.env.CLINIC_TIMEZONE ?? 'Asia/Hebron',
  },
  mail: {
    resendApiKey: process.env.RESEND_API_KEY ?? '',
    from: process.env.MAIL_FROM ?? 'Mawid <onboarding@resend.dev>',
  },
  calendar: {
    apiUrl: process.env.CALENDAR_API_URL ?? 'https://api.aladhan.com/v1',
  },
});
