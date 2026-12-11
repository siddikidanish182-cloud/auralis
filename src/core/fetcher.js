/**
 * Hardened HTTP fetching layer.
 *  - SSRF protection: every hop (including redirects) must resolve to a public IP
 *  - Manual redirect handling with a hop limit
 *  - Hard timeouts and streamed body size limits
 */
import dns from 'node:dns/promises';
import net from 'node:net';
import { config } from '../config.js';
import { AuditError } from './errors.js';

export function normalizeUrl(input) {
  if (!input || typeof input !== 'string' || !input.trim()) {
    throw new AuditError('Please enter a website address, e.g. example.com', 400, 'INVALID_URL');
  }
  let raw = input.trim();
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new AuditError('That does not look like a valid website address.', 400, 'INVALID_URL');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new AuditError('Only http:// and https:// websites can be audited.', 400, 'INVALID_URL');
  }
  if (!url.hostname.includes('.') && !config.allowPrivateHosts) {
    throw new AuditError('Please enter a full domain name, e.g. example.com', 400, 'INVALID_URL');
  }
  url.hash = '';
  return url;
}

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
    return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
  }
  return true;
}

async function assertPublicHost(hostname) {
  if (config.allowPrivateHosts) return;
  const host = hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new AuditError('Private or local addresses cannot be audited.', 400, 'PRIVATE_HOST');
  }
  let addresses;
  try {
    addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  } catch {
    throw new AuditError(`We could not find "${host}". Please check the spelling of the domain.`, 422, 'DNS_FAILED');
  }
  if (!addresses.length || addresses.some((a) => isPrivateIp(a.address))) {
    throw new AuditError('Private or local addresses cannot be audited.', 400, 'PRIVATE_HOST');
  }
}

async function readBody(res, maxBytes) {
  if (!res.body) return { text: '', bytes: 0, truncated: false };
  const reader = res.body.getReader();
  const chunks = [];
  let bytes = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      truncated = true;
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
  }
  return { text: Buffer.concat(chunks).toString('utf8'), bytes, truncated };
}

/** GET a URL with all safety limits applied. */
export async function safeFetch(target, { timeoutMs, maxBytes, accept }) {
  let current = new URL(target);
  for (let hop = 0; hop <= config.maxRedirects; hop += 1) {
    await assertPublicHost(current.hostname);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const started = performance.now();
    try {
      const res = await fetch(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'user-agent': config.userAgent,
          accept,
          'accept-language': 'en-US,en;q=0.9,hi;q=0.8',
        },
      });
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel().catch(() => {});
        current = new URL(location, current);
        continue;
      }
      const ttfbMs = Math.round(performance.now() - started);
      const body = await readBody(res, maxBytes);
      return {
        url: current.href,
        status: res.status,
        headers: Object.fromEntries(res.headers.entries()),
        ttfbMs,
        totalMs: Math.round(performance.now() - started),
        redirects: hop,
        ...body,
      };
    } catch (err) {
      if (err instanceof AuditError) throw err;
      if (err.name === 'AbortError') {
        throw new AuditError(`The website took longer than ${Math.round(timeoutMs / 1000)}s to respond.`, 504, 'TIMEOUT');
      }
      throw new AuditError('We could not connect to this website. It may be offline or blocking automated visits.', 502, 'CONNECT_FAILED');
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AuditError('The website redirected too many times.', 422, 'TOO_MANY_REDIRECTS');
}

export async function fetchPage(url) {
  const page = await safeFetch(url, {
    timeoutMs: config.requestTimeoutMs,
    maxBytes: config.maxHtmlBytes,
    accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
  });
  if (page.status >= 400) {
    throw new AuditError(`The website responded with an error (HTTP ${page.status}).`, 422, 'HTTP_ERROR');
  }
  const type = page.headers['content-type'] || '';
  if (type && !/html|xml/i.test(type)) {
    throw new AuditError(`This address returns "${type.split(';')[0]}", not a web page.`, 422, 'NOT_HTML');
  }
  return page;
}

/** Download linked stylesheets in parallel. Failures are recorded, never fatal. */
export async function fetchStylesheets($, baseUrl) {
  const hrefs = [];
  $('link[rel~="stylesheet"][href], link[rel="preload"][as="style"][href]').each((_, el) => {
    try {
      const href = new URL($(el).attr('href'), baseUrl).href;
      if (!hrefs.includes(href) && /^https?:/.test(href)) hrefs.push(href);
    } catch { /* ignore malformed href */ }
  });

  const selected = hrefs.slice(0, config.maxStylesheets);
  const settled = await Promise.allSettled(
    selected.map((href) =>
      safeFetch(href, { timeoutMs: config.assetTimeoutMs, maxBytes: config.maxCssBytes, accept: 'text/css,*/*;q=0.1' }),
    ),
  );

  const files = settled.map((s, i) => ({
    url: selected[i],
    ok: s.status === 'fulfilled' && s.value.status < 400,
    bytes: s.status === 'fulfilled' ? s.value.bytes : 0,
  }));
  const css = settled
    .filter((s) => s.status === 'fulfilled' && s.value.status < 400)
    .map((s) => s.value.text)
    .join('\n');

  return { css, files, discovered: hrefs.length };
}
