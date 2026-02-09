import 'dotenv/config';

const requiredEnv = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'DATABASE_URL'];

requiredEnv.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`La variable d'environnement ${key} est requise`);
  }
});

export const env = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET as string,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET as string,
  jwtExpiration: process.env.JWT_EXPIRATION ?? '15m',
  jwtRefreshExpiration: process.env.JWT_REFRESH_EXPIRATION ?? '7d',
  refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
  databaseUrl: process.env.DATABASE_URL as string,
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean),
};
