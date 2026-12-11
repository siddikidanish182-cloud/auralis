/**
 * Auralis HTTP server — serves the web console and the audit API.
 *
 *   POST /api/audit   { "url": "example.com" }   → full audit report (JSON)
 *   GET  /api/health                              → liveness probe
 */
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { auditUrl } from './core/engine.js';
import { normalizeUrl } from './core/fetcher.js';
import { AuditError } from './core/errors.js';
import { logger } from './utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));

// Security headers.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  );
  next();
});

app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h', extensions: ['html'] }));

// Fixed-window in-memory rate limiter (swap for Redis when running multiple instances).
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const entry = hits.get(key);
  if (!entry || now - entry.start > config.rateLimit.windowMs) {
    hits.set(key, { start: now, count: 1 });
    return next();
  }
  entry.count += 1;
  if (entry.count > config.rateLimit.max) {
    res.setHeader('Retry-After', Math.ceil((entry.start + config.rateLimit.windowMs - now) / 1000));
    return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many audits in a short time. Please wait a minute.' } });
  }
  return next();
}
setInterval(() => {
  const cutoff = Date.now() - config.rateLimit.windowMs;
  for (const [k, v] of hits) if (v.start < cutoff) hits.delete(k);
}, 60_000).unref();

// Short-lived result cache + in-flight de-duplication.
const cache = new Map();
const inflight = new Map();

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', engine: 'Auralis Design Intelligence', version: config.version, uptimeSec: Math.round(process.uptime()) });
});

app.post('/api/audit', rateLimit, async (req, res, next) => {
  try {
    const key = normalizeUrl(req.body?.url).href;
    const fresh = req.body?.fresh === true;
    const cached = cache.get(key);
    if (!fresh && cached && Date.now() - cached.at < config.cacheTtlMs) {
      res.setHeader('X-Auralis-Cache', 'HIT');
      return res.json(cached.report);
    }
    if (!inflight.has(key)) {
      inflight.set(key, auditUrl(key).finally(() => inflight.delete(key)));
    }
    const report = await inflight.get(key);
    cache.set(key, { at: Date.now(), report });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    logger.info('audit.completed', { url: key, score: report.score, ms: report.meta.durationMs });
    res.setHeader('X-Auralis-Cache', 'MISS');
    return res.json(report);
  } catch (err) {
    return next(err);
  }
});

app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown API route.' } }));

// Centralised error handler — never leaks stack traces to clients.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err instanceof AuditError) {
    logger.warn('audit.rejected', { code: err.code, message: err.message });
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body must be valid JSON.' } });
  }
  logger.error('audit.crashed', { message: err.message, stack: err.stack });
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong while auditing this site. Please try again.' } });
});

const server = app.listen(config.port, () => {
  logger.info('server.started', { url: `http://localhost:${config.port}`, version: config.version });
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    logger.info('server.stopping', { signal });
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  });
}

export default app;
