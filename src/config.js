/**
 * Central runtime configuration.
 * Every value can be overridden through environment variables (see .env.example).
 */
const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const config = Object.freeze({
  version: '2.4.0',
  port: int(process.env.PORT, 4310),

  /** Never enable in production: allows auditing localhost / private network hosts. */
  allowPrivateHosts: process.env.ALLOW_PRIVATE_HOSTS === 'true',

  requestTimeoutMs: int(process.env.REQUEST_TIMEOUT_MS, 15000),
  assetTimeoutMs: int(process.env.ASSET_TIMEOUT_MS, 8000),
  maxRedirects: 5,
  maxHtmlBytes: 5 * 1024 * 1024,
  maxCssBytes: 1.5 * 1024 * 1024,
  maxStylesheets: int(process.env.MAX_STYLESHEETS, 10),

  cacheTtlMs: int(process.env.CACHE_TTL_MS, 10 * 60 * 1000),
  rateLimit: {
    windowMs: 60 * 1000,
    max: int(process.env.RATE_LIMIT_PER_MIN, 20),
  },

  userAgent:
    process.env.AURALIS_USER_AGENT ||
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 AuralisAudit/2.4',
});
