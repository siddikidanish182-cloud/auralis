/** Minimal structured logger (JSON lines in production, readable lines in development). */
const pretty = process.env.NODE_ENV !== 'production';

function write(level, event, data = {}) {
  const entry = { time: new Date().toISOString(), level, event, ...data };
  if (pretty) {
    const extras = Object.entries(data).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' ');
    const out = `[${entry.time.slice(11, 19)}] ${level.toUpperCase().padEnd(5)} ${event} ${extras}`;
    (level === 'error' ? console.error : console.log)(out);
  } else {
    (level === 'error' ? console.error : console.log)(JSON.stringify(entry));
  }
}

export const logger = {
  info: (e, d) => write('info', e, d),
  warn: (e, d) => write('warn', e, d),
  error: (e, d) => write('error', e, d),
};
