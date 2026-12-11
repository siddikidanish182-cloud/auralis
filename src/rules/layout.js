import { result as r, pct } from './helpers.js';

const category = 'layout';

export default [
  {
    id: 'lay-viewport',
    category,
    severity: 'critical',
    weight: 5,
    effort: 'quick',
    title: 'Mobile viewport configured',
    why: 'Most visitors browse on phones. Without a viewport tag the site renders as a tiny desktop page on mobile.',
    fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> inside <head>.',
    check(ctx) {
      const content = ctx.$('meta[name="viewport"]').attr('content') || '';
      if (!content) return r(0, 'No viewport meta tag — the site will not adapt to mobile screens.');
      if (!/width\s*=\s*device-width/i.test(content)) return r(0.4, 'Viewport tag exists but does not use width=device-width.', [content]);
      return r(1, 'Mobile viewport is correctly configured.', [content]);
    },
  },
  {
    id: 'lay-responsive',
    category,
    severity: 'critical',
    weight: 5,
    effort: 'large',
    title: 'Responsive breakpoints',
    why: 'A layout that does not adapt between phone, tablet and desktop looks broken to a large share of visitors.',
    fix: 'Design mobile-first and add media queries (e.g. 640px, 1024px) or use a responsive framework so every section reflows gracefully.',
    check(ctx) {
      const queries = (ctx.css.match(/@media[^{]*(min|max)-width/gi) || []).length;
      const fluid = /clamp\(|minmax\(|auto-fit|auto-fill/i.test(ctx.css);
      if (queries >= 3 || (queries >= 1 && fluid)) return r(1, `${queries} responsive media queries found${fluid ? ' plus fluid sizing' : ''}.`);
      if (queries >= 1) return r(0.6, `Only ${queries} responsive media quer${queries === 1 ? 'y' : 'ies'} — some sections may not adapt.`);
      return r(fluid ? 0.6 : 0.1, fluid ? 'Fluid sizing used but no width breakpoints.' : 'No responsive media queries found in the CSS.');
    },
  },
  {
    id: 'lay-fixed-width',
    category,
    severity: 'high',
    weight: 3,
    effort: 'medium',
    title: 'No rigid fixed-width containers',
    why: 'Hard-coded widths (e.g. width: 1200px) cause horizontal scrolling and cut-off content on smaller screens.',
    fix: 'Replace fixed widths with max-width + width: 100%, or use percentage / grid-based widths.',
    check(ctx) {
      const hits = [...ctx.css.matchAll(/(?:^|[;{\s])width\s*:\s*(\d{4,})px/gi)].map((m) => `width: ${m[1]}px`);
      if (!hits.length) return r(1, 'No rigid desktop-only widths detected.');
      return r(hits.length > 5 ? 0.3 : 0.65, `${hits.length} fixed widths of 1000px+ may break on mobile.`, [...new Set(hits)]);
    },
  },
  {
    id: 'lay-structure',
    category,
    severity: 'medium',
    weight: 3,
    effort: 'medium',
    title: 'Clear page structure',
    why: 'Well-defined header, content sections and footer create visual rhythm and make the page easy to scan.',
    fix: 'Organise the page into distinct <header>, <main>, <section> blocks and a <footer>, each with generous vertical spacing (80–120px on desktop).',
    check(ctx) {
      const { $ } = ctx;
      const parts = {
        header: $('header, [role="banner"]').length > 0,
        main: $('main, [role="main"]').length > 0,
        sections: $('section, article').length >= 2,
        footer: $('footer, [role="contentinfo"]').length > 0,
      };
      const present = Object.values(parts).filter(Boolean).length;
      const missing = Object.entries(parts).filter(([, v]) => !v).map(([k]) => k);
      return r(present / 4, present === 4 ? 'Header, main content, sections and footer are all defined.' : `Missing structural blocks: ${missing.join(', ')}.`);
    },
  },
  {
    id: 'lay-footer',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Useful footer',
    why: 'Visitors who reach the bottom are looking for contact details, key links or reassurance — an empty footer is a dead end.',
    fix: 'Add a footer with logo, short tagline, key page links, contact details, social icons and copyright line.',
    check(ctx) {
      const footer = ctx.$('footer').last();
      if (!footer.length) return r(0.2, 'No footer found.');
      const links = footer.find('a').length;
      if (links >= 5) return r(1, `Footer contains ${links} useful links.`);
      return r(0.6, `Footer is thin (${links} links).`);
    },
  },
  {
    id: 'lay-image-dimensions',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Stable layout while loading',
    why: 'Images without set dimensions make content jump as the page loads — it feels glitchy and causes mis-clicks.',
    fix: 'Add width and height attributes (or CSS aspect-ratio) to every image.',
    check(ctx) {
      const imgs = ctx.$('img').toArray();
      if (!imgs.length) return r(null, 'No images to evaluate.');
      const ok = imgs.filter((el) => {
        const $el = ctx.$(el);
        return ($el.attr('width') && $el.attr('height')) || /aspect-ratio|height\s*:/i.test($el.attr('style') || '');
      }).length;
      const share = ok / imgs.length;
      return r(share >= 0.8 ? 1 : share, `${pct(share)} of images declare their dimensions.`);
    },
  },
];
