import { result as r, pct } from './helpers.js';

const category = 'performance';

export default [
  {
    id: 'perf-response',
    category,
    severity: 'high',
    weight: 4,
    effort: 'medium',
    title: 'Fast server response',
    why: 'Every extra second of waiting increases the number of visitors who give up before the page appears.',
    fix: 'Enable page caching, use a CDN (e.g. Cloudflare) and upgrade slow shared hosting.',
    check(ctx) {
      const ms = ctx.ttfbMs;
      if (ms == null) return r(null, 'Response time not measured.');
      if (ms <= 800) return r(1, `Server responded in ${ms}ms.`);
      if (ms <= 1800) return r(0.6, `Server took ${ms}ms to respond — noticeable delay.`);
      return r(0.2, `Server took ${ms}ms to respond — visitors may leave before it loads.`);
    },
  },
  {
    id: 'perf-html-weight',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'medium',
    title: 'Lean page markup',
    why: 'Bloated HTML (often from page builders) slows down rendering, especially on mobile data.',
    fix: 'Remove unused page-builder sections, inline SVG sprites and hidden duplicate content.',
    check(ctx) {
      const kb = Math.round(ctx.htmlBytes / 1024);
      if (kb <= 250) return r(1, `HTML document is ${kb} KB.`);
      if (kb <= 700) return r(0.6, `HTML document is heavy (${kb} KB).`);
      return r(0.2, `HTML document is very heavy (${kb} KB).`);
    },
  },
  {
    id: 'perf-scripts',
    category,
    severity: 'medium',
    weight: 3,
    effort: 'large',
    title: 'Controlled third-party scripts',
    why: 'Each script (chat widgets, trackers, sliders) delays interaction and can make scrolling feel sluggish.',
    fix: 'Audit plugins and tags; remove unused ones and load the rest with defer or after user interaction.',
    check(ctx) {
      const n = ctx.$('script[src]').length;
      if (n <= 12) return r(1, `${n} external scripts.`);
      if (n <= 25) return r(0.6, `${n} external scripts — consider trimming.`);
      return r(0.25, `${n} external scripts are slowing the page down.`);
    },
  },
  {
    id: 'perf-render-blocking',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Non-blocking script loading',
    why: 'Scripts in <head> without defer/async force the browser to show a blank screen while they download.',
    fix: 'Add defer to scripts in <head> (or move them before </body>).',
    check(ctx) {
      const { $ } = ctx;
      const blocking = $('head script[src]').toArray().filter((el) => {
        const $el = $(el);
        return $el.attr('async') === undefined && $el.attr('defer') === undefined && $el.attr('type') !== 'module';
      });
      if (blocking.length <= 1) return r(1, 'No significant render-blocking scripts.');
      return r(blocking.length > 4 ? 0.3 : 0.65, `${blocking.length} render-blocking scripts in <head>.`, blocking.map((el) => ($(el).attr('src') || '').split('?')[0].split('/').pop()));
    },
  },
  {
    id: 'perf-lazy-images',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Lazy-loaded images',
    why: 'Loading every image up-front wastes bandwidth and delays what the visitor actually sees first.',
    fix: 'Add loading="lazy" to images below the first screen (keep the hero image eager).',
    check(ctx) {
      const imgs = ctx.$('img').toArray();
      if (imgs.length <= 4) return r(null, 'Too few images for lazy-loading to matter.');
      const below = imgs.slice(3);
      const lazy = below.filter((el) => {
        const $el = ctx.$(el);
        return $el.attr('loading') === 'lazy' || $el.attr('data-src') || $el.attr('data-lazy-src') || /lazy/i.test($el.attr('class') || '');
      }).length;
      const share = lazy / below.length;
      return r(share >= 0.7 ? 1 : share, `${pct(share)} of below-the-fold images are lazy-loaded.`);
    },
  },
  {
    id: 'perf-image-formats',
    category,
    severity: 'low',
    weight: 2,
    effort: 'medium',
    title: 'Modern image formats',
    why: 'WebP/AVIF images are typically far smaller than JPEG/PNG at the same quality, so pages load faster and look just as sharp.',
    fix: 'Convert photos to WebP or AVIF (Squoosh, a CDN or a WordPress plugin can automate this).',
    check(ctx) {
      const { $ } = ctx;
      const srcs = $('img').map((_, el) => ($(el).attr('src') || $(el).attr('data-src') || '').split('?')[0].toLowerCase()).get().filter((s) => s && !s.startsWith('data:'));
      if (srcs.length < 2) return r(null, 'Too few images to evaluate formats.');
      const modern = srcs.filter((s) => /\.(webp|avif|svg)$/.test(s) || /\/_next\/image|format=(webp|avif|auto)/.test(s)).length + $('picture source[type*="webp"], picture source[type*="avif"]').length;
      const share = Math.min(1, modern / srcs.length);
      return r(share >= 0.6 ? 1 : 0.3 + share, `${pct(share)} of images use modern formats.`);
    },
  },
  {
    id: 'perf-compression',
    category,
    severity: 'low',
    weight: 1,
    effort: 'quick',
    title: 'Text compression enabled',
    why: 'Gzip/Brotli compression shrinks HTML, CSS and JS considerably at no visual cost.',
    fix: 'Enable Brotli or Gzip compression in your hosting control panel or CDN.',
    check(ctx) {
      const enc = ctx.headers['content-encoding'];
      if (!Object.keys(ctx.headers).length) return r(null, 'Response headers unavailable.');
      return enc ? r(1, `Responses are compressed (${enc}).`) : r(0.3, 'HTML is served without compression.');
    },
  },
  {
    id: 'perf-font-display',
    category,
    severity: 'low',
    weight: 1,
    effort: 'quick',
    title: 'Text visible while fonts load',
    why: 'Without font-display: swap, text can stay invisible for seconds while web fonts download.',
    fix: 'Add font-display: swap to @font-face rules, or &display=swap to the Google Fonts URL.',
    check(ctx) {
      const gf = ctx.$('link[href*="fonts.googleapis"]').map((_, el) => ctx.$(el).attr('href')).get();
      const faces = (ctx.css.match(/@font-face/gi) || []).length;
      if (!gf.length && !faces) return r(null, 'No web fonts loaded.');
      const ok = gf.every((h) => /display=(swap|optional|fallback)/.test(h)) && (!faces || /font-display\s*:\s*(swap|optional|fallback)/i.test(ctx.css));
      return ok ? r(1, 'Web fonts use a swap strategy.') : r(0.5, 'Some web fonts may block text rendering.');
    },
  },
];
