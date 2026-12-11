import { result as r } from './helpers.js';

const category = 'seo';
const meta = (ctx, sel) => (ctx.$(sel).attr('content') || '').trim();

export default [
  {
    id: 'seo-title',
    category,
    severity: 'high',
    weight: 4,
    effort: 'quick',
    title: 'Compelling page title',
    why: 'The title is the headline people see in Google results and browser tabs — it directly affects how many click through.',
    fix: 'Write a 30–60 character title: "Primary Service in City | Brand Name".',
    check(ctx) {
      const t = ctx.$('head title').first().text().trim();
      if (!t) return r(0, 'The page has no <title>.');
      if (t.length < 15) return r(0.5, `Title is very short (${t.length} characters).`, [t]);
      if (t.length > 65) return r(0.7, `Title is ${t.length} characters and will be cut off in search results.`, [t]);
      return r(1, `Well-sized title (${t.length} characters).`, [t]);
    },
  },
  {
    id: 'seo-description',
    category,
    severity: 'medium',
    weight: 3,
    effort: 'quick',
    title: 'Meta description',
    why: 'The description is your free advert in search results. Without one, Google picks random text from the page.',
    fix: 'Write a 120–160 character summary with the main benefit and a call-to-action.',
    check(ctx) {
      const d = meta(ctx, 'meta[name="description" i]');
      if (!d) return r(0, 'No meta description.');
      if (d.length < 60) return r(0.6, `Meta description is short (${d.length} characters).`, [d]);
      if (d.length > 170) return r(0.8, `Meta description is long (${d.length} characters) and will be truncated.`, [d]);
      return r(1, 'Good meta description.', [d]);
    },
  },
  {
    id: 'seo-open-graph',
    category,
    severity: 'high',
    weight: 3,
    effort: 'quick',
    title: 'Attractive share preview (Open Graph)',
    why: 'When the link is shared on WhatsApp, LinkedIn or Facebook, Open Graph tags decide whether it shows a rich card with image — or a bare link.',
    fix: 'Add og:title, og:description and a 1200×630px og:image designed with your branding.',
    check(ctx) {
      const tags = ['og:title', 'og:description', 'og:image'].filter((p) => meta(ctx, `meta[property="${p}"]`));
      if (tags.length === 3) return r(1, 'Complete Open Graph preview configured.', [meta(ctx, 'meta[property="og:image"]')]);
      const missing = ['og:title', 'og:description', 'og:image'].filter((p) => !tags.includes(p));
      return r(tags.length / 3 * 0.7, `Missing share-preview tags: ${missing.join(', ')}.`);
    },
  },
  {
    id: 'seo-twitter',
    category,
    severity: 'low',
    weight: 1,
    effort: 'quick',
    title: 'X / Twitter card',
    why: 'A twitter:card tag gives a large image preview when the site is shared on X.',
    fix: 'Add <meta name="twitter:card" content="summary_large_image">.',
    check: (ctx) => (meta(ctx, 'meta[name="twitter:card"]') ? r(1, 'Twitter card configured.') : r(0.4, 'No twitter:card tag.')),
  },
  {
    id: 'seo-canonical',
    category,
    severity: 'low',
    weight: 1,
    effort: 'quick',
    title: 'Canonical URL',
    why: 'A canonical tag prevents duplicate versions of the page from splitting search ranking.',
    fix: 'Add <link rel="canonical" href="https://yourdomain.com/page">.',
    check: (ctx) => (ctx.$('link[rel="canonical"]').attr('href') ? r(1, 'Canonical URL set.') : r(0.5, 'No canonical URL declared.')),
  },
  {
    id: 'seo-structured-data',
    category,
    severity: 'low',
    weight: 2,
    effort: 'medium',
    title: 'Rich results (structured data)',
    why: 'Structured data can unlock star ratings, business hours and logos directly in Google results — making the listing stand out.',
    fix: 'Add JSON-LD for Organization / LocalBusiness (name, logo, address, phone, social profiles).',
    check(ctx) {
      const blocks = ctx.$('script[type="application/ld+json"]').map((_, el) => ctx.$(el).text()).get();
      if (!blocks.length) return r(0.3, 'No structured data found.');
      const types = [...new Set(blocks.join(' ').match(/"@type"\s*:\s*"([^"]+)"/g)?.map((m) => m.split('"')[3]) || [])];
      return r(1, 'Structured data is present.', types);
    },
  },
];
