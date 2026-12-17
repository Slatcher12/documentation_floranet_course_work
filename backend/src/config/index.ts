import path from 'path';

/**
 * Централізована конфігурація застосунку (12-factor: значення можна перевизначити змінними оточення).
 */
export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'floranet-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  dbFile: process.env.DB_FILE ?? path.resolve(__dirname, '../../data/floranet.db'),
  outboxDir: process.env.OUTBOX_DIR ?? path.resolve(__dirname, '../../data/outbox'),
  catalogCacheTtlMs: Number(process.env.CATALOG_CACHE_TTL_MS ?? 60_000),
};
