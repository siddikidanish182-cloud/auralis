import { result as r, plural } from './helpers.js';

const category = 'firstImpression';

export default [
  {
    id: 'fi-headline',
    category,
    severity: 'critical',
    weight: 5,
    effort: 'quick',
    title: 'One clear primary headline',
    why: 'Visitors form a first impression within seconds. A single bold headline tells them instantly what the company does and why it matters to them.',
    fix: 'Use exactly one <h1> at the top of the page that states your core value in 4–12 words, e.g. "Handcrafted furniture, delivered in 7 days".',
    check(ctx) {
      const h1s = ctx.$('h1').toArray().map(ctx.textOf).filter(Boolean);
      if (!h1s.length) return r(0, 'No H1 headline found — the page has no clear primary message.');
      if (h1s.length > 1) return r(0.5, `${h1s.length} H1 headlines compete for attention.`, h1s);
      const words = h1s[0].split(/\s+/).length;
      if (words > 14) return r(0.6, `The headline is ${words} words long — too long to read at a glance.`, h1s);
      if (words < 2) return r(0.7, 'The headline is a single word, so it probably does not explain the offer.', h1s);
      return r(1, 'One focused H1 headline found.', h1s);
    },
  },
  {
    id: 'fi-cta-top',
    category,
    severity: 'critical',
    weight: 5,
    effort: 'quick',
    title: 'Call-to-action in the hero area',
    why: 'If the next step is not visible straight away, interested visitors leave without contacting, buying or booking.',
    fix: 'Place one high-contrast button directly under the headline with an action verb ("Get a free quote", "Book a demo"). Add a softer secondary link beside it if needed.',
    check(ctx) {
      const top = ctx.ctas.filter((c) => c.inTop);
      if (top.length) return r(1, `Call-to-action visible near the top: "${top[0].label}".`, top.map((c) => c.label));
      if (ctx.ctas.length) return r(0.4, 'Calls-to-action exist, but only further down the page.', ctx.ctas.map((c) => c.label));
      return r(0, 'No clear call-to-action button was detected anywhere on the page.');
    },
  },
  {
    id: 'fi-hero',
    category,
    severity: 'high',
    weight: 4,
    effort: 'medium',
    title: 'Defined hero section',
    why: 'A designed hero section (headline + supporting line + visual + button) is the strongest tool for making a site feel premium on first load.',
    fix: 'Build a full-width hero: headline, one-sentence subheading, primary button, and a strong product/team photo or illustration on a clean background.',
    check(ctx) {
      const { $ } = ctx;
      const named = $('[class*="hero" i], [id*="hero" i], [class*="banner" i], [class*="jumbotron" i], [class*="masthead" i], [class*="slider" i]').length;
      const h1 = $('h1').first();
      const container = h1.closest('section, header, div');
      const hasVisual = container.length && (container.find('img, picture, video, svg').length > 0 || /background/i.test(container.attr('style') || ''));
      if (named && hasVisual) return r(1, 'A hero section with a headline and supporting visual was found.');
      if (named || hasVisual) return r(0.7, named ? 'A hero/banner area exists but no strong visual sits beside the headline.' : 'The headline has a visual nearby, but no clearly structured hero section.');
      return r(0.3, 'No distinct hero section detected — the page opens without a designed first screen.');
    },
  },
  {
    id: 'fi-subheadline',
    category,
    severity: 'medium',
    weight: 3,
    effort: 'quick',
    title: 'Supporting value statement',
    why: 'The headline grabs attention; the line under it convinces. Without it visitors must scroll to understand the offer.',
    fix: 'Add a 12–30 word sentence directly below the H1 explaining who you help, how, and the main benefit.',
    check(ctx) {
      const { $ } = ctx;
      const h1 = $('h1').first();
      if (!h1.length) return r(0, 'There is no headline to support.');
      const candidates = [
        ...h1.nextAll('p, h2, h3, div, span').slice(0, 3).toArray(),
        ...h1.parent().nextAll().slice(0, 2).toArray(),
      ];
      const line = candidates.map(ctx.textOf).find((t) => {
        const w = t.split(/\s+/).length;
        return w >= 6 && w <= 45;
      });
      return line ? r(1, 'A supporting sentence follows the headline.', [line]) : r(0.4, 'No concise supporting sentence found near the headline.');
    },
  },
  {
    id: 'fi-navigation',
    category,
    severity: 'high',
    weight: 3,
    effort: 'medium',
    title: 'Focused main navigation',
    why: 'Too few menu items hides important pages; too many overwhelms visitors and makes the brand feel cluttered.',
    fix: 'Keep 4–7 top-level menu items (e.g. Services, Work, About, Pricing, Contact). Move secondary links into the footer or dropdowns.',
    check(ctx) {
      const { $ } = ctx;
      const nav = $('nav, [role="navigation"], header').first();
      if (!nav.length) return r(0.2, 'No navigation menu (<nav>) was detected.');
      const top = nav.find('ul').first().children('li');
      const count = top.length || nav.find('a').length;
      if (count === 0) return r(0.3, 'The navigation contains no links.');
      if (count > 12) return r(0.4, `${plural(count, 'menu item')} at the top level — visitors face too many choices.`);
      if (count > 8) return r(0.7, `${plural(count, 'menu item')} — consider trimming to 7 or fewer.`);
      return r(1, `Navigation has a focused ${plural(count, 'top-level item')}.`);
    },
  },
  {
    id: 'fi-logo',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Brand logo in the header',
    why: 'A visible logo anchors brand recognition and is the conventional way back to the homepage.',
    fix: 'Place a crisp SVG logo at the top-left of the header and link it to the homepage.',
    check(ctx) {
      const { $ } = ctx;
      const logo = $('header img, header svg, nav img, [class*="logo" i] img, [class*="logo" i] svg, img[alt*="logo" i], img[src*="logo" i], [class*="logo" i], [id*="logo" i]').first();
      return logo.length ? r(1, 'A logo element was found in the header area.') : r(0.3, 'No logo detected in the header.');
    },
  },
];
